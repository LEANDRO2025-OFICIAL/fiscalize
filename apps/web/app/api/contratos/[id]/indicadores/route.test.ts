import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registrarEvento } from "@contratacao/db/auditoria";
import { comOrganizacao, type Tx } from "@contratacao/db/client";
import { getSessao, type Sessao } from "@/lib/sessao";
import { contratoIndicador } from "@contratacao/db/schema";
import { GET, POST, PATCH, DELETE } from "./route";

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
const INDICADOR_ID = "10000000-0000-4000-8000-000000000004";
const indicador = {
  nome: "Pontualidade das entregas",
  meta: "Entregar dentro do prazo",
  peso: 1.5,
  faixas: [{ ate_percentual_atendido: 100, fator: 1 }],
};

const selecionar = vi.fn();
const retornarInsercao = vi.fn();
const inserirValores = vi.fn(() => ({ returning: retornarInsercao }));
const atualizarValores = vi.fn(() => ({ where: async () => undefined }));
const excluir = vi.fn(() => ({ where: async () => undefined }));
const db = {
  select: () => ({ from: () => ({ where: selecionar }) }),
  insert: () => ({ values: inserirValores }),
  update: () => ({ set: atualizarValores }),
  delete: excluir,
};

const handlers = { GET, POST, PATCH, DELETE };
type Metodo = keyof typeof handlers;
const corpos: Partial<Record<Metodo, object>> = { POST: indicador, PATCH: { ativo: false } };

function chamar(metodo: Metodo, {
  id = ID,
  origem = ORIGEM,
  consulta = metodo === "DELETE" || metodo === "PATCH" ? `?indicador=${INDICADOR_ID}` : "",
  corpo = corpos[metodo],
} = {}) {
  const url = new URL(`/api/contratos/${id}/indicadores${consulta}`, ORIGEM);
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
    tipo, entidade: "contrato_indicador", entidadeId: INDICADOR_ID, payload,
  }, db);
}

describe("indicadores do contrato", () => {
  describe.each(["GET", "POST", "PATCH", "DELETE"] as const)("%s", (metodo) => {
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

  it.each(["POST", "PATCH", "DELETE"] as const)("%s retorna 403 para outra origem", async (metodo) => {
    const resposta = await chamar(metodo, { origem: "https://outra-origem.example" });
    expect(resposta.status).toBe(403);
    expect(await resposta.json()).toEqual({ erro: "Requisição não permitida." });
    expect(getSessao).not.toHaveBeenCalled();
    semAcessoAoBanco();
  });

  it("POST retorna 422 para peso inválido", async () => {
    const resposta = await chamar("POST", { corpo: { ...indicador, peso: 0 } });
    expect(resposta.status).toBe(422);
    expect(await resposta.json()).toEqual({ erro: "O peso deve ser maior que zero." });
    semAcessoAoBanco();
  });

  it("PATCH retorna 422 para ativo fora do tipo booleano", async () => {
    const resposta = await chamar("PATCH", { corpo: { ativo: "false" } });
    expect(resposta.status).toBe(422);
    expect(await resposta.json()).toEqual({ erro: "Valor de ativo inválido." });
    semAcessoAoBanco();
  });

  it("DELETE retorna 422 para indicador inválido", async () => {
    const resposta = await chamar("DELETE", { consulta: "?indicador=uuid-invalido" });
    expect(resposta.status).toBe(422);
    semAcessoAoBanco();
  });

  it("GET lista os registros do contrato", async () => {
    const indicadores = [{ id: INDICADOR_ID, ...indicador, peso: "1.50", descricao: null, ativo: true }];
    selecionar.mockResolvedValueOnce([{ id: ID }]).mockReturnValueOnce({ orderBy: async () => indicadores });
    const resposta = await chamar("GET");
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ indicadores });
    expect(registrarEvento).not.toHaveBeenCalled();
  });

  it("POST cadastra o indicador e audita a criação", async () => {
    selecionar.mockResolvedValueOnce([{ id: ID }]);
    retornarInsercao.mockResolvedValueOnce([{ id: INDICADOR_ID }]);

    const resposta = await chamar("POST");
    expect(resposta.status).toBe(201);
    expect(await resposta.json()).toEqual({ id: INDICADOR_ID });
    expect(inserirValores).toHaveBeenCalledWith({
      ...indicador, peso: "1.50", ativo: true, descricao: null,
      contratoId: ID, organizacaoId: sessao.organizacaoId,
    });
    conferirEvento("criacao", {
      contratoId: ID, nome: indicador.nome, peso: "1.50", faixas: indicador.faixas,
    });
  });

  it("PATCH desativa o indicador e audita a alteração", async () => {
    selecionar.mockResolvedValueOnce([{ id: INDICADOR_ID }]);

    const resposta = await chamar("PATCH");
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ ok: true });
    expect(atualizarValores).toHaveBeenCalledWith({ ativo: false });
    conferirEvento("alteracao", { contratoId: ID, ativo: false });
  });

  it("DELETE remove o indicador sem apuração e audita a exclusão", async () => {
    selecionar.mockResolvedValueOnce([{ nome: indicador.nome }]).mockReturnValueOnce({ limit: async () => [] });

    const resposta = await chamar("DELETE");
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ ok: true });
    expect(excluir).toHaveBeenCalledWith(contratoIndicador);
    conferirEvento("exclusao", { contratoId: ID, nome: indicador.nome });
  });

  it("DELETE retorna 409 e preserva o indicador com apuração registrada", async () => {
    selecionar.mockResolvedValueOnce([{ nome: indicador.nome }])
      .mockReturnValueOnce({ limit: async () => [{ id: "apuracao-existente" }] });

    const resposta = await chamar("DELETE");
    expect(resposta.status).toBe(409);
    expect(excluir).not.toHaveBeenCalled();
    expect(registrarEvento).not.toHaveBeenCalled();
  });
});
