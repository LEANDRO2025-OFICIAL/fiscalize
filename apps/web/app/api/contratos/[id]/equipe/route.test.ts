import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registrarEvento } from "@contratacao/db/auditoria";
import { comOrganizacao, type Tx } from "@contratacao/db/client";
import { getSessao, type Sessao } from "@/lib/sessao";
import { contratoEquipe } from "@contratacao/db/schema";
import { GET, POST, DELETE } from "./route";

vi.mock("@/lib/sessao", () => ({ getSessao: vi.fn() }));
vi.mock("@contratacao/db/client", () => ({ comOrganizacao: vi.fn() }));
vi.mock("@contratacao/db/auditoria", () => ({ registrarEvento: vi.fn() }));

const ID = "10000000-0000-4000-8000-000000000001";
const sessao: Sessao = {
  usuarioId: "10000000-0000-4000-8000-000000000002",
  organizacaoId: "10000000-0000-4000-8000-000000000003",
  papel: "controlador",
  sid: "sessao-de-teste",
};
const ORIGEM = "https://fiscalize.example";
const MEMBRO_ID = "10000000-0000-4000-8000-000000000004";
const membro = { nome: "Fiscal Exemplo", funcao: "fiscal_tecnico", matricula: null };

const selecionar = vi.fn();
const retornarInsercao = vi.fn();
const inserirValores = vi.fn(() => ({ returning: retornarInsercao }));
const retornarExclusao = vi.fn();
const excluir = vi.fn(() => ({ where: () => ({ returning: retornarExclusao }) }));
const db = {
  select: () => ({ from: () => ({ where: selecionar }) }),
  insert: () => ({ values: inserirValores }),
  delete: excluir,
};

const handlers = { GET, POST, DELETE };
type Metodo = keyof typeof handlers;
const corpos: Partial<Record<Metodo, object>> = { POST: membro };

function chamar(metodo: Metodo, {
  id = ID,
  origem = ORIGEM,
  consulta = metodo === "DELETE" ? `?membro=${MEMBRO_ID}` : "",
  corpo = corpos[metodo],
} = {}) {
  const url = new URL(`/api/contratos/${id}/equipe${consulta}`, ORIGEM);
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
  vi.mocked(comOrganizacao).mockImplementation((_organizacaoId, executar) => executar(db as unknown as Tx));
});

afterEach(() => vi.unstubAllEnvs());

function semAcessoAoBanco() {
  expect(comOrganizacao).not.toHaveBeenCalled();
  expect(registrarEvento).not.toHaveBeenCalled();
}

function conferirEvento(tipo: string, payload: object) {
  expect(comOrganizacao).toHaveBeenCalledWith(sessao.organizacaoId, expect.any(Function));
  expect(registrarEvento).toHaveBeenCalledTimes(1);
  expect(registrarEvento).toHaveBeenCalledWith({
    organizacaoId: sessao.organizacaoId, atorId: sessao.usuarioId,
    tipo, entidade: "contrato_equipe", entidadeId: MEMBRO_ID, payload,
  }, db);
}

describe("equipe do contrato", () => {
  describe.each(["GET", "POST", "DELETE"] as const)("%s", (metodo) => {
    it.each(["fornecedor", "leitor", "fiscal"] as const)("retorna 403 para %s", async (papel) => {
      vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel });

      const resposta = await chamar(metodo);
      expect(resposta.status).toBe(403);
      semAcessoAoBanco();
    });

    it("retorna 404 para UUID inválido", async () => {
      const resposta = await chamar(metodo, { id: "uuid-invalido" });
      expect(resposta.status).toBe(404);
      semAcessoAoBanco();
    });
  });

  it.each(["POST", "DELETE"] as const)("%s retorna 403 para outra origem", async (metodo) => {
    const resposta = await chamar(metodo, { origem: "https://outra-origem.example" });
    expect(resposta.status).toBe(403);
    expect(await resposta.json()).toEqual({ erro: "Requisição não permitida." });
    expect(getSessao).not.toHaveBeenCalled();
    semAcessoAoBanco();
  });

  it("POST retorna 422 para função inválida", async () => {
    const resposta = await chamar("POST", { corpo: { ...membro, funcao: "invalida" } });
    expect(resposta.status).toBe(422);
    expect(await resposta.json()).toEqual({ erro: "Função inválida." });
    semAcessoAoBanco();
  });

  it("DELETE retorna 422 para membro inválido", async () => {
    const resposta = await chamar("DELETE", { consulta: "?membro=uuid-invalido" });
    expect(resposta.status).toBe(422);
    semAcessoAoBanco();
  });

  it("GET lista os registros do contrato", async () => {
    const equipe = [{ id: MEMBRO_ID, ...membro }];
    selecionar.mockResolvedValueOnce([{ id: ID }]).mockReturnValueOnce({ orderBy: async () => equipe });
    const resposta = await chamar("GET");
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ equipe });
    expect(registrarEvento).not.toHaveBeenCalled();
  });

  it("POST cadastra um membro e audita a criação", async () => {
    selecionar.mockResolvedValueOnce([{ id: ID }]);
    retornarInsercao.mockResolvedValueOnce([{ id: MEMBRO_ID }]);

    const resposta = await chamar("POST");
    expect(resposta.status).toBe(201);
    expect(await resposta.json()).toEqual({ id: MEMBRO_ID });
    expect(inserirValores).toHaveBeenCalledWith({
      ...membro, usuarioId: null, contratoId: ID, organizacaoId: sessao.organizacaoId,
    });
    conferirEvento("criacao", { contratoId: ID, ...membro });
  });

  it("DELETE remove um membro e audita a exclusão", async () => {
    retornarExclusao.mockResolvedValueOnce([{ id: MEMBRO_ID, ...membro }]);

    const resposta = await chamar("DELETE");
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ ok: true });
    expect(excluir).toHaveBeenCalledWith(contratoEquipe);
    conferirEvento("exclusao", { contratoId: ID, funcao: membro.funcao, nome: membro.nome });
  });
});
