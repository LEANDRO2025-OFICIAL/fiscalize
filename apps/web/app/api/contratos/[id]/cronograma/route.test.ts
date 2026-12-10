import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { registrarEvento } from "@contratacao/db/auditoria";
import { comOrganizacao, type Tx } from "@contratacao/db/client";
import { contrato, contratoCronograma, medicao } from "@contratacao/db/schema";
import { exigirFiscalDesignado } from "@/lib/designacao";
import { getSessao, type Sessao } from "@/lib/sessao";
import { GET, PUT } from "./route";

vi.mock("@/lib/sessao", () => ({ getSessao: vi.fn() }));
vi.mock("@contratacao/db/client", () => ({ comOrganizacao: vi.fn() }));
vi.mock("@contratacao/db/auditoria", () => ({ registrarEvento: vi.fn() }));
vi.mock("@/lib/designacao", () => ({ exigirFiscalDesignado: vi.fn() }));

const ID = "10000000-0000-4000-8000-000000000001";
const sessao: Sessao = {
  usuarioId: "10000000-0000-4000-8000-000000000002",
  organizacaoId: "10000000-0000-4000-8000-000000000003",
  papel: "controlador",
  sid: "sessao-de-teste",
};
const ORIGEM = "https://fiscalize.example";
const previsoes = [{ competencia: "2026-05", percentualFisicoPrevisto: "50", valorPrevisto: "500" }];
const buscarContrato = vi.fn();
const bloquearContrato = vi.fn();
const excluir = vi.fn();
const inserir = vi.fn();

const db = {
  select: () => ({
    from: (tabela: unknown) => ({
      where: () => {
        if (tabela === contrato) return Object.assign(buscarContrato(), { for: bloquearContrato });
        if (tabela === contratoCronograma) return { orderBy: async () => previsoes };
        if (tabela === medicao) return [{ competencia: "2026-05-01", valorLiquido: "400", situacao: "aprovada" }];
        throw new Error("Tabela inesperada");
      },
    }),
  }),
  delete: (tabela: unknown) => {
    expect(tabela).toBe(contratoCronograma);
    return { where: excluir };
  },
  insert: (tabela: unknown) => {
    expect(tabela).toBe(contratoCronograma);
    return { values: inserir };
  },
};

const handlers = { GET, PUT };
function chamar(metodo: keyof typeof handlers, { id = ID, origem = ORIGEM, corpo = { previsoes } as unknown } = {}) {
  const url = new URL(`/api/contratos/${id}/cronograma`, ORIGEM);
  return handlers[metodo](new Request(url, {
    method: metodo,
    headers: { host: url.host, origin: origem, "content-type": "application/json" },
    body: metodo === "PUT" ? JSON.stringify(corpo) : null,
  }), { params: Promise.resolve({ id }) });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("ORIGENS_PERMITIDAS", "");
  vi.mocked(getSessao).mockResolvedValue(sessao);
  vi.mocked(exigirFiscalDesignado).mockResolvedValue(null);
  vi.mocked(comOrganizacao).mockImplementation((_org, executar) => executar(db as unknown as Tx));
  buscarContrato.mockImplementation(() => [{ valorGlobal: "1000" }]);
  bloquearContrato.mockResolvedValue([{ valorGlobal: "1000" }]);
});
afterEach(() => vi.unstubAllEnvs());

describe("cronograma do contrato", () => {
  it.each(["GET", "PUT"] as const)("%s recusa fornecedor", async (metodo) => {
    vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "fornecedor" });
    expect((await chamar(metodo)).status).toBe(403);
    expect(comOrganizacao).not.toHaveBeenCalled();
  });

  it.each(["GET", "PUT"] as const)("%s retorna 404 para UUID inválido ou contrato ausente", async (metodo) => {
    expect((await chamar(metodo, { id: "inválido" })).status).toBe(404);
    expect(comOrganizacao).not.toHaveBeenCalled();
    buscarContrato.mockReturnValue([]);
    bloquearContrato.mockResolvedValue([]);
    expect((await chamar(metodo)).status).toBe(404);
    expect(excluir).not.toHaveBeenCalled();
  });

  it.each(["fiscal", "leitor"] as const)("PUT recusa o papel %s", async (papel) => {
    vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel });
    expect((await chamar("PUT")).status).toBe(403);
    expect(comOrganizacao).not.toHaveBeenCalled();
  });

  it("PUT recusa origem diferente antes de acessar o banco", async () => {
    expect((await chamar("PUT", { origem: "https://outro.example" })).status).toBe(403);
    expect(comOrganizacao).not.toHaveBeenCalled();
  });

  it.each([null, { previsoes: [{ ...previsoes[0], valorPrevisto: "1000.01" }] }])("PUT valida antes de escrever (%j)", async (corpo) => {
    expect((await chamar("PUT", { corpo })).status).toBe(422);
    expect(excluir).not.toHaveBeenCalled();
    expect(registrarEvento).not.toHaveBeenCalled();
  });

  it("GET retorna previsão e curva S para leitura autorizada", async () => {
    vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "leitor" });
    const resposta = await chamar("GET");
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toMatchObject({ previsoes, curvaS: [{ valorRealizado: 400, status: "atrasado" }] });
    expect(exigirFiscalDesignado).toHaveBeenCalledWith(db, { ...sessao, papel: "leitor" }, ID);
  });

  it("GET recusa fiscal sem designação", async () => {
    vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "fiscal" });
    vi.mocked(exigirFiscalDesignado).mockResolvedValue(new NextResponse(null, { status: 403 }));
    expect((await chamar("GET")).status).toBe(403);
  });

  it("PUT bloqueia o contrato, substitui todas as linhas e audita na mesma transação", async () => {
    expect((await chamar("PUT")).status).toBe(200);
    expect(comOrganizacao).toHaveBeenCalledOnce();
    expect(comOrganizacao).toHaveBeenCalledWith(sessao.organizacaoId, expect.any(Function));
    expect(bloquearContrato).toHaveBeenCalledWith("update");
    expect(excluir).toHaveBeenCalledOnce();
    expect(inserir).toHaveBeenCalledWith([{ ...previsoes[0], organizacaoId: sessao.organizacaoId, contratoId: ID }]);
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({
      entidade: "contrato_cronograma", entidadeId: ID, atorId: sessao.usuarioId,
      payload: { contratoId: ID, totalCompetencias: 1 },
    }), db);
  });

  it("PUT aceita lista vazia para remover o cronograma", async () => {
    expect((await chamar("PUT", { corpo: { previsoes: [] } })).status).toBe(200);
    expect(excluir).toHaveBeenCalledOnce();
    expect(inserir).not.toHaveBeenCalled();
    expect(registrarEvento).toHaveBeenCalledOnce();
  });
});
