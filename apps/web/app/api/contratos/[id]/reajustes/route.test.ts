import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { registrarEvento } from "@contratacao/db/auditoria";
import { comOrganizacao, type Tx } from "@contratacao/db/client";
import { contrato, contratoReajuste } from "@contratacao/db/schema";
import { exigirFiscalDesignado } from "@/lib/designacao";
import { getSessao, type Sessao } from "@/lib/sessao";
import { GET, POST } from "./route";
import { GET as APOSTILA } from "./[reajusteId]/apostila/route";

vi.mock("@/lib/sessao", () => ({ getSessao: vi.fn() }));
vi.mock("@contratacao/db/client", () => ({ comOrganizacao: vi.fn() }));
vi.mock("@contratacao/db/auditoria", () => ({ registrarEvento: vi.fn() }));
vi.mock("@/lib/designacao", () => ({ exigirFiscalDesignado: vi.fn() }));

const id = "10000000-0000-4000-8000-000000000001";
const reajusteId = "10000000-0000-4000-8000-000000000004";
const sessao: Sessao = {
  usuarioId: "10000000-0000-4000-8000-000000000002",
  organizacaoId: "10000000-0000-4000-8000-000000000003",
  papel: "fiscal",
  sid: "sessao-de-teste",
};
const c = { id, numero: "01/2024", objeto: "Serviços", fornecedorNome: "Fictícia", dataBaseOrcamento: "2024-06-01", dataFim: "2027-06-01" };
const entrada = { indice: "IPCA", indiceInicial: "100", indiceFinal: "110" };
const proposta = {
  id: reajusteId, dataBase: c.dataBaseOrcamento, anualidade: "2025-06-01",
  indice: "IPCA", indiceInicial: "100.00000000", indiceFinal: "110.00000000", percentual: "10.00000000",
  saldoAnteriorCentavos: 50_000, saldoNovoCentavos: 55_000,
  valorAnteriorCentavos: 100_000, valorNovoCentavos: 105_000, situacao: "proposto",
};

const buscarContrato = vi.fn();
const buscarProposta = vi.fn();
const inserir = vi.fn();
const atualizar = vi.fn();
const inserirRetorno = vi.fn();
const valores = vi.fn();
const db = {
  select: (campos?: object) => ({
    from: (tabela: unknown) => {
      if (tabela === contrato && campos) return { leftJoin: () => ({ where: () => ({ groupBy: valores }) }) };
      if (tabela === contrato) return {
        where: () => Object.assign(Promise.resolve(buscarContrato()), { for: buscarContrato }),
      };
      return { where: () => Object.assign(Promise.resolve(buscarProposta()), { orderBy: buscarProposta }) };
    },
  }),
  insert: (tabela: unknown) => ({
    values: (campos: unknown) => {
      inserir(tabela, campos);
      return { onConflictDoNothing: () => ({ returning: inserirRetorno }) };
    },
  }),
  update: (tabela: unknown) => ({ set: (campos: unknown) => ({ where: () => atualizar(tabela, campos) }) }),
};

const origem = "https://fiscalize.example";
function chamar(acao: "post" | "listar" | "apostila", {
  contratoId = id, registroId = reajusteId, origemPost = origem, corpo = entrada as unknown, formato = "md",
} = {}) {
  const caminho = `/api/contratos/${contratoId}/reajustes`;
  const contexto = { params: Promise.resolve({ id: contratoId, reajusteId: registroId }) };
  if (acao === "apostila") return APOSTILA(new Request(`${origem}${caminho}/${registroId}/apostila?formato=${formato}`), contexto);
  if (acao === "listar") return GET(new Request(origem + caminho), contexto);
  return POST(new Request(origem + caminho, {
    method: "POST", headers: { host: new URL(origem).host, origin: origemPost, "content-type": "application/json" },
    body: JSON.stringify(corpo),
  }), contexto);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("ORIGENS_PERMITIDAS", "");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2025-06-01T12:00:00Z"));
  vi.mocked(getSessao).mockResolvedValue(sessao);
  vi.mocked(exigirFiscalDesignado).mockResolvedValue(null);
  vi.mocked(comOrganizacao).mockImplementation((_org, executar) => executar(db as unknown as Tx));
  buscarContrato.mockReturnValue([c]);
  buscarProposta.mockReturnValue([proposta]);
  inserirRetorno.mockResolvedValue([{ id: reajusteId }]);
  valores.mockResolvedValue([{ global: "100000", saldo: "50000" }]);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("rotas de reajuste", () => {
  it.each(["post", "listar", "apostila"] as const)("%s exige papel de gestão e designação do fiscal", async (acao) => {
    for (const papel of ["fornecedor", "leitor"] as const) {
      vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel });
      expect((await chamar(acao)).status).toBe(403);
    }
    expect(comOrganizacao).not.toHaveBeenCalled();
    vi.mocked(getSessao).mockResolvedValue(sessao);
    vi.mocked(exigirFiscalDesignado).mockResolvedValue(new NextResponse(null, { status: 403 }));
    expect((await chamar(acao)).status).toBe(403);
    expect(exigirFiscalDesignado).toHaveBeenCalledWith(db, sessao, id, true);
  });

  it.each(["post", "listar", "apostila"] as const)("%s recusa contrato inválido ou fora do órgão", async (acao) => {
    expect((await chamar(acao, { contratoId: "inválido" })).status).toBe(404);
    expect(comOrganizacao).not.toHaveBeenCalled();
    buscarContrato.mockReturnValue([]);
    expect((await chamar(acao)).status).toBe(404);
    expect(comOrganizacao).toHaveBeenCalledWith(sessao.organizacaoId, expect.any(Function));
  });

  it("recusa POST de outra origem e valida a data-base", async () => {
    expect((await chamar("post", { origemPost: "https://outro.example" })).status).toBe(403);
    expect(comOrganizacao).not.toHaveBeenCalled();
    expect((await chamar("post", { corpo: { acao: "data_base", dataBase: "2025-02-29" } })).status).toBe(422);
    expect((await chamar("post", { corpo: { acao: "data_base", dataBase: "2025-06-02" } })).status).toBe(422);
    expect(atualizar).not.toHaveBeenCalled();
    expect((await chamar("post", { corpo: { acao: "data_base", dataBase: "2024-03-01" } })).status).toBe(200);
    expect(atualizar).toHaveBeenCalledWith(contrato, { dataBaseOrcamento: "2024-03-01" });
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({ tipo: "alteracao", entidadeId: id }), db);
  });

  it("simula sem persistir, registra com auditoria e lista a proposta", async () => {
    const simulacao = await chamar("post", { corpo: { acao: "simular", ...entrada } });
    expect(simulacao.status).toBe(200);
    const { calculo } = await simulacao.json();
    expect(calculo).toMatchObject({ saldoNovoCentavos: 55_000, valorNovoCentavos: 105_000, anualidade: "2025-06-01" });
    expect(inserir).not.toHaveBeenCalled();
    expect(registrarEvento).not.toHaveBeenCalled();

    const resposta = await chamar("post", { corpo: { acao: "propor", ...entrada, previa: JSON.stringify(calculo) } });
    expect(resposta.status).toBe(201);
    expect(inserir).toHaveBeenCalledWith(contratoReajuste, {
      ...calculo, organizacaoId: sessao.organizacaoId, contratoId: id, criadoPor: sessao.usuarioId,
    });
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({ entidade: "contrato_reajuste", entidadeId: reajusteId }), db);
    expect(await (await chamar("listar")).json()).toEqual({ dataBase: c.dataBaseOrcamento, reajustes: [proposta] });
  });

  it("recusa índices inválidos, anualidade incompleta e prévia desatualizada", async () => {
    expect((await chamar("post", { corpo: { ...entrada, indiceInicial: 0 } })).status).toBe(422);
    buscarContrato.mockReturnValue([{ ...c, dataBaseOrcamento: "2024-06-02" }]);
    expect((await chamar("post")).status).toBe(422);
    buscarContrato.mockReturnValue([c]);
    expect((await chamar("post", { corpo: { ...entrada, previa: "{}" } })).status).toBe(409);
    expect(inserir).not.toHaveBeenCalled();
    expect(registrarEvento).not.toHaveBeenCalled();
  });

  it("recusa proposta repetida sem duplicar o evento", async () => {
    inserirRetorno.mockResolvedValue([]);
    expect((await chamar("post")).status).toBe(409);
    expect(registrarEvento).not.toHaveBeenCalled();
  });

  it("serve a minuta em Markdown e Word, validando formato e vínculo do registro", async () => {
    const md = await chamar("apostila");
    expect(md.headers.get("content-type")).toContain("text/markdown");
    expect(await md.text()).toContain("[PREENCHER referência legal a conferir]");
    const word = await chamar("apostila", { formato: "docx" });
    expect(word.status).toBe(200);
    expect(word.headers.get("content-type")).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    expect(word.headers.get("content-disposition")).toContain(".docx");
    expect((await chamar("apostila", { formato: "pdf" })).status).toBe(422);
    expect((await chamar("apostila", { registroId: "inválido" })).status).toBe(404);
    buscarProposta.mockReturnValue([]);
    expect((await chamar("apostila")).status).toBe(404);
  });
});
