import { beforeEach, describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { POST } from "../app/api/pncp/conciliacao/route";
import { LIMITE_CSV_PNCP } from "./pncp-conciliacao";

const { getSessao, comOrganizacao, select, from, where, orderBy } = vi.hoisted(() => ({
  getSessao: vi.fn(),
  comOrganizacao: vi.fn(),
  select: vi.fn(),
  from: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
}));

vi.mock("./sessao", () => ({ getSessao }));
vi.mock("@contratacao/db/client", () => ({ comOrganizacao }));

const org = "00000000-0000-4000-8000-000000000001";
const cabecalho = "numero;cnpj;objeto;valor;data assinatura;modalidade";
const csv = `${cabecalho}\n1/2025;00000000000000;Material escolar;1000,00;03/02/2025;Licitação`;

function upload(body: string | ReadableStream<Uint8Array>, headers?: HeadersInit) {
  return new Request("https://fiscalize.test/api/pncp/conciliacao", {
    method: "POST",
    headers: {
      host: "fiscalize.test",
      origin: "https://fiscalize.test",
      "content-type": "text/csv",
      ...headers,
    },
    body,
    duplex: "half",
  } as RequestInit & { duplex: "half" });
}

beforeEach(() => {
  vi.resetAllMocks();
  getSessao.mockResolvedValue({ organizacaoId: org, papel: "controlador" });
  comOrganizacao.mockImplementation((_org, consultar) => consultar({ select }));
  select.mockReturnValue({ from });
  from.mockReturnValue({ where });
  where.mockReturnValue({ orderBy });
  orderBy.mockResolvedValue([]);
});

describe("POST /api/pncp/conciliacao", () => {
  it.each([
    ["cabeçalho inválido", "ano;objeto\n2025;Material", 1],
    ["linha inválida mesmo com outra válida", `${csv}\n2/2025;00000000000000;Material;1000,00;31/02/2025;Licitação`, 3],
    ["aspas sem fechamento", `${csv}\n2/2025;00000000000000;"Material;1000;2025-02-03;Licitação`, 3],
  ])("rejeita CSV com %s antes de consultar o banco", async (_caso, entrada, linha) => {
    const resposta = await POST(upload(entrada));
    expect(resposta.status).toBe(422);
    expect(await resposta.json()).toMatchObject({ erros: [{ linha }] });
    expect(comOrganizacao).not.toHaveBeenCalled();
  });

  it("rejeita CSV que contém apenas cabeçalho", async () => {
    const resposta = await POST(upload(cabecalho));
    expect(resposta.status).toBe(422);
    expect(comOrganizacao).not.toHaveBeenCalled();
  });

  it("rejeita CSV acima de 2 MB mesmo sem Content-Length", async () => {
    const req = upload(new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(LIMITE_CSV_PNCP));
        controller.enqueue(new Uint8Array(1));
        controller.close();
      },
    }));
    expect(req.headers.has("content-length")).toBe(false);
    expect((await POST(req)).status).toBe(413);
    expect(comOrganizacao).not.toHaveBeenCalled();
  });

  it("recusa outros tipos de arquivo", async () => {
    expect((await POST(upload(csv, { "content-type": "text/plain" }))).status).toBe(415);
    expect(comOrganizacao).not.toHaveBeenCalled();
  });

  it("exige origem permitida e papel autorizado", async () => {
    expect((await POST(upload(csv, { origin: "https://outro.test" }))).status).toBe(403);
    expect(getSessao).not.toHaveBeenCalled();
    getSessao.mockResolvedValue({ organizacaoId: org, papel: "fiscal" });
    expect((await POST(upload(csv))).status).toBe(403);
    expect(comOrganizacao).not.toHaveBeenCalled();
  });

  it("indica publicação não localizada e prazo vencido quando o órgão não tem contratos", async () => {
    const resposta = await POST(upload(csv));
    expect(resposta.status).toBe(200);
    const resultado = await resposta.json();
    expect(resultado.casados).toEqual([]);
    expect(resultado.soNoErp).toMatchObject([{ prazoLimite: "2025-03-03", situacao: "publicacao_atrasada" }]);
    expect(resultado.csv).toContain("so_no_erp_atrasado");
    expect(resultado.csv).toContain("Sem vínculo no cadastro local");
    expect(resultado.csv).toContain("# Indicador da comparação local:");
    expect(resultado.csv).not.toMatch(/Não localizado no PNCP|# Conformidade:/);
    expect(resultado.csv).not.toMatch(/art\. 94|conclusão jurídica/);
    expect(resultado).not.toHaveProperty("fundamento");
    expect(resultado).not.toHaveProperty("nota");
    expect(comOrganizacao).toHaveBeenCalledWith(org, expect.any(Function));
    const filtro = new PgDialect().sqlToQuery(where.mock.calls[0]![0] as SQL);
    expect(filtro.sql).toContain('"contrato"."organizacao_id" = $1');
    expect(filtro.sql).toContain('"contrato"."pncp_numero_controle" is not null');
    expect(filtro.params).toEqual([org]);
  });

  it("detecta divergências de valor e assinatura e exporta o resultado", async () => {
    orderBy.mockResolvedValue([{
      numero: "001/2025",
      pncpNumeroControle: "controle-ficticio",
      objeto: "Material escolar",
      fornecedorCnpj: "00.000.000/0000-00",
      fornecedorNome: "Fornecedor fictício",
      valorGlobal: "1500.00",
      dataAssinatura: "2025-02-04",
    }]);
    const resposta = await POST(upload(csv));
    expect(resposta.status).toBe(200);
    const resultado = await resposta.json();
    expect(resultado.casados).toMatchObject([{
      divergencias: [{ campo: "valor" }, { campo: "dataAssinatura" }],
      pncp: { dataPublicacaoPncp: null },
    }]);
    expect(resultado.publicadosForaDoPrazo).toEqual([]);
    expect(resultado.csv).toContain(";valor;");
    expect(resultado.csv).toContain(";dataAssinatura;");
  });
});
