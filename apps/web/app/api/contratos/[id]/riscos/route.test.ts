import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registrarEvento } from "@contratacao/db/auditoria";
import { comOrganizacao, type Tx } from "@contratacao/db/client";
import { getSessao, type Sessao } from "@/lib/sessao";
import { exigirFiscalDesignado } from "@/lib/designacao";
import { contratoRisco } from "@contratacao/db/schema";
import { GET, POST, PATCH, DELETE } from "./route";

vi.mock("@/lib/sessao", () => ({ getSessao: vi.fn() }));
vi.mock("@contratacao/db/client", () => ({ comOrganizacao: vi.fn() }));
vi.mock("@contratacao/db/auditoria", () => ({ registrarEvento: vi.fn() }));
vi.mock("@/lib/designacao", () => ({ exigirFiscalDesignado: vi.fn() }));

const ID = "10000000-0000-4000-8000-000000000001";
const RISCO_ID = "10000000-0000-4000-8000-000000000004";
const sessao: Sessao = {
  usuarioId: "10000000-0000-4000-8000-000000000002",
  organizacaoId: "10000000-0000-4000-8000-000000000003",
  papel: "controlador",
  sid: "sessao-de-teste",
};
const ORIGEM = "https://fiscalize.example";
const novoRisco = { descricao: "Atraso na entrega", probabilidade: 4, impacto: 4, alocacao: "contratada" };

const selecionar = vi.fn();
const retornarInsercao = vi.fn();
const inserirValores = vi.fn(() => ({ returning: retornarInsercao }));
const atualizarValores = vi.fn((_v: object) => ({ where: async () => undefined }));
const retornarExclusao = vi.fn();
const excluir = vi.fn(() => ({ where: () => ({ returning: retornarExclusao }) }));
const db = {
  select: () => ({ from: () => ({ where: selecionar }) }),
  insert: () => ({ values: inserirValores }),
  update: () => ({ set: atualizarValores }),
  delete: excluir,
};

const handlers = { GET, POST, PATCH, DELETE };
type Metodo = keyof typeof handlers;
const corpos: Partial<Record<Metodo, object>> = { POST: novoRisco, PATCH: { situacao: "mitigado", resposta: "Plano de contingência" } };

function chamar(metodo: Metodo, {
  id = ID, origem = ORIGEM,
  consulta = metodo === "DELETE" || metodo === "PATCH" ? `?risco=${RISCO_ID}` : "",
  corpo = corpos[metodo],
} = {}) {
  const url = new URL(`/api/contratos/${id}/riscos${consulta}`, ORIGEM);
  const request = new Request(url, {
    method: metodo,
    headers: { host: url.host, origin: origem, "content-type": "application/json" },
    body: JSON.stringify(corpo),
  });
  return handlers[metodo](request, { params: Promise.resolve({ id }) });
}

beforeEach(() => {
  vi.clearAllMocks();
  selecionar.mockReset();
  retornarInsercao.mockReset();
  retornarExclusao.mockReset();
  vi.stubEnv("ORIGENS_PERMITIDAS", "");
  vi.mocked(getSessao).mockResolvedValue(sessao);
  vi.mocked(exigirFiscalDesignado).mockResolvedValue(null);
  vi.mocked(comOrganizacao).mockImplementation((_organizacaoId, executar) => executar(db as unknown as Tx));
});
afterEach(() => vi.unstubAllEnvs());

function semAcessoAoBanco() {
  expect(comOrganizacao).not.toHaveBeenCalled();
  expect(registrarEvento).not.toHaveBeenCalled();
}

describe("riscos do contrato", () => {
  describe.each(["GET", "POST", "PATCH", "DELETE"] as const)("%s", (metodo) => {
    it("retorna 403 para fornecedor", async () => {
      vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "fornecedor" });
      expect((await chamar(metodo)).status).toBe(403);
      semAcessoAoBanco();
    });
    it("retorna 404 para UUID inválido", async () => {
      expect((await chamar(metodo, { id: "uuid-invalido" })).status).toBe(404);
      semAcessoAoBanco();
    });
  });

  it.each(["POST", "DELETE"] as const)("%s retorna 403 para fiscal e leitor", async (metodo) => {
    for (const papel of ["fiscal", "leitor"] as const) {
      vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel });
      expect((await chamar(metodo)).status).toBe(403);
    }
    semAcessoAoBanco();
  });

  it("PATCH retorna 403 para leitor", async () => {
    vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "leitor" });
    expect((await chamar("PATCH")).status).toBe(403);
    semAcessoAoBanco();
  });

  it.each(["POST", "PATCH", "DELETE"] as const)("%s retorna 403 para outra origem", async (metodo) => {
    const resposta = await chamar(metodo, { origem: "https://outra-origem.example" });
    expect(resposta.status).toBe(403);
    expect(await resposta.json()).toEqual({ erro: "Requisição não permitida." });
    expect(getSessao).not.toHaveBeenCalled();
    semAcessoAoBanco();
  });

  it("POST retorna 422 para probabilidade inválida", async () => {
    const resposta = await chamar("POST", { corpo: { ...novoRisco, probabilidade: 9 } });
    expect(resposta.status).toBe(422);
    expect(await resposta.json()).toEqual({ erro: "Probabilidade deve ser de 1 a 5." });
    semAcessoAoBanco();
  });

  it("PATCH e DELETE retornam 422 para risco inválido", async () => {
    expect((await chamar("PATCH", { consulta: "?risco=x" })).status).toBe(422);
    expect((await chamar("DELETE", { consulta: "?risco=x" })).status).toBe(422);
    semAcessoAoBanco();
  });

  it("GET lista os riscos do contrato", async () => {
    const riscos = [{ id: RISCO_ID, ...novoRisco, causa: null, consequencia: null, resposta: null, responsavel: null, situacao: "aberto" }];
    selecionar.mockResolvedValueOnce([{ id: ID }]).mockReturnValueOnce({ orderBy: async () => riscos });
    const resposta = await chamar("GET");
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ riscos });
  });

  it("GET do fiscal não designado devolve 403 da designação", async () => {
    vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "fiscal" });
    vi.mocked(exigirFiscalDesignado).mockResolvedValue(new Response(JSON.stringify({ erro: "x" }), { status: 403 }) as never);
    selecionar.mockResolvedValueOnce([{ id: ID }]);
    expect((await chamar("GET")).status).toBe(403);
  });

  it("POST cadastra o risco e audita a criação com o nível", async () => {
    selecionar.mockResolvedValueOnce([{ id: ID }]);
    retornarInsercao.mockResolvedValueOnce([{ id: RISCO_ID }]);
    const resposta = await chamar("POST");
    expect(resposta.status).toBe(201);
    expect(await resposta.json()).toEqual({ id: RISCO_ID });
    expect(inserirValores).toHaveBeenCalledWith(expect.objectContaining({ organizacaoId: sessao.organizacaoId, contratoId: ID, descricao: "Atraso na entrega", probabilidade: 4, impacto: 4, alocacao: "contratada", situacao: "aberto" }));
    expect(registrarEvento).toHaveBeenCalledWith({
      organizacaoId: sessao.organizacaoId, atorId: sessao.usuarioId, tipo: "criacao", entidade: "contrato_risco", entidadeId: RISCO_ID,
      payload: { contratoId: ID, probabilidade: 4, impacto: 4, nivel: "critico", alocacao: "contratada" },
    }, db);
  });

  it("PATCH do controlador altera qualquer campo", async () => {
    selecionar.mockResolvedValueOnce([{ situacao: "aberto", probabilidade: 4, impacto: 4 }]);
    const resposta = await chamar("PATCH", { corpo: { impacto: 2, descricao: "Novo texto" } });
    expect(resposta.status).toBe(200);
    expect(atualizarValores).toHaveBeenCalledWith(expect.objectContaining({ impacto: 2, descricao: "Novo texto" }));
    expect(registrarEvento).toHaveBeenCalledTimes(1);
  });

  it("PATCH do fiscal designado muda situação e resposta e audita", async () => {
    vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "fiscal" });
    selecionar.mockResolvedValueOnce([{ situacao: "aberto", probabilidade: 4, impacto: 4 }]);
    const resposta = await chamar("PATCH");
    expect(resposta.status).toBe(200);
    expect(exigirFiscalDesignado).toHaveBeenCalledWith(db, expect.objectContaining({ papel: "fiscal" }), ID);
    expect(atualizarValores).toHaveBeenCalledWith(expect.objectContaining({ situacao: "mitigado", resposta: "Plano de contingência" }));
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({ tipo: "alteracao", entidade: "contrato_risco", entidadeId: RISCO_ID, payload: { contratoId: ID, campos: ["resposta", "situacao"], situacaoDe: "aberto", situacaoPara: "mitigado" } }), db);
  });

  it("PATCH do fiscal com outro campo retorna 422 sem tocar no banco", async () => {
    vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "fiscal" });
    const resposta = await chamar("PATCH", { corpo: { impacto: 1 } });
    expect(resposta.status).toBe(422);
    semAcessoAoBanco();
  });

  it("PATCH do fiscal não designado retorna 403 e não altera", async () => {
    vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "fiscal" });
    vi.mocked(exigirFiscalDesignado).mockResolvedValue(new Response(JSON.stringify({ erro: "x" }), { status: 403 }) as never);
    expect((await chamar("PATCH")).status).toBe(403);
    expect(atualizarValores).not.toHaveBeenCalled();
    expect(registrarEvento).not.toHaveBeenCalled();
  });

  it("PATCH retorna 404 se o risco não existe", async () => {
    selecionar.mockResolvedValueOnce([]);
    expect((await chamar("PATCH")).status).toBe(404);
    expect(atualizarValores).not.toHaveBeenCalled();
  });

  it("DELETE remove o risco e audita a exclusão", async () => {
    retornarExclusao.mockResolvedValueOnce([{ id: RISCO_ID, probabilidade: 4, impacto: 4 }]);
    const resposta = await chamar("DELETE");
    expect(resposta.status).toBe(200);
    expect(excluir).toHaveBeenCalledWith(contratoRisco);
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({ tipo: "exclusao", entidade: "contrato_risco", entidadeId: RISCO_ID, payload: { contratoId: ID, probabilidade: 4, impacto: 4 } }), db);
  });

  it("DELETE retorna 404 se não existe", async () => {
    retornarExclusao.mockResolvedValueOnce([]);
    expect((await chamar("DELETE")).status).toBe(404);
    expect(registrarEvento).not.toHaveBeenCalled();
  });
});
