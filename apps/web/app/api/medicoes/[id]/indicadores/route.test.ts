import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registrarEvento } from "@contratacao/db/auditoria";
import { comOrganizacao, type Tx } from "@contratacao/db/client";
import { getSessao, type Sessao } from "@/lib/sessao";
import { medicaoIndicador } from "@contratacao/db/schema";
import { DELETE, GET, PUT } from "./route";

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
const CONTRATO_ID = "10000000-0000-4000-8000-000000000004";
const INDICADOR_ID = "10000000-0000-4000-8000-000000000005";
const APURACAO_ID = "10000000-0000-4000-8000-000000000006";
const apuracao = { indicadorId: INDICADOR_ID, percentualAtendido: "87,50", observacao: " Entrega conferida. " };
const medicaoEmEdicao = { contratoId: CONTRATO_ID, situacao: "rascunho" };

const selecionar = vi.fn();
const retornarInsercao = vi.fn();
const atualizarEmConflito = vi.fn(() => ({ returning: retornarInsercao }));
const inserirValores = vi.fn(() => ({ onConflictDoUpdate: atualizarEmConflito }));
const retornarExclusao = vi.fn();
const excluir = vi.fn(() => ({ where: () => ({ returning: retornarExclusao }) }));
const db = {
  select: () => ({ from: () => ({ where: selecionar }) }),
  insert: () => ({ values: inserirValores }),
  delete: excluir,
};

const handlers = { GET, PUT, DELETE };
type Metodo = keyof typeof handlers;

function chamar(metodo: Metodo, {
  id = ID,
  origem = ORIGEM,
  consulta = metodo === "DELETE" ? `?indicador=${INDICADOR_ID}` : "",
  corpo = metodo === "PUT" ? apuracao : undefined,
}: { id?: string; origem?: string; consulta?: string; corpo?: object } = {}) {
  const url = new URL(`/api/medicoes/${id}/indicadores${consulta}`, ORIGEM);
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

function conferirEvento(tipo: string, dados: object) {
  expect(comOrganizacao).toHaveBeenCalledWith(sessao.organizacaoId, expect.any(Function));
  expect(registrarEvento).toHaveBeenCalledTimes(1);
  expect(registrarEvento).toHaveBeenCalledWith({
    organizacaoId: sessao.organizacaoId, atorId: sessao.usuarioId,
    tipo, entidade: "medicao_indicador", entidadeId: APURACAO_ID,
    payload: { medicaoId: ID, indicadorId: INDICADOR_ID, ...dados },
  }, db);
}

describe("indicadores da medição", () => {
  describe.each(["GET", "PUT", "DELETE"] as const)("%s", (metodo) => {
    it.each(["fornecedor", "leitor"] as const)("retorna 403 para %s", async (papel) => {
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

  describe.each(["PUT", "DELETE"] as const)("%s", (metodo) => {
    it("retorna 403 para outra origem", async () => {
      const resposta = await chamar(metodo, { origem: "https://outra-origem.example" });
      expect(resposta.status).toBe(403);
      expect(await resposta.json()).toEqual({ erro: "Requisição não permitida." });
      expect(getSessao).not.toHaveBeenCalled();
      semAcessoAoBanco();
    });

    it("retorna 403 para fiscal não designado para o contrato", async () => {
      vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "fiscal" });
      selecionar.mockResolvedValueOnce([medicaoEmEdicao])
        .mockResolvedValueOnce([{ fiscalId: "10000000-0000-4000-8000-000000000007" }])
        .mockResolvedValueOnce([]);

      const resposta = await chamar(metodo);
      expect(resposta.status).toBe(403);
      expect(await resposta.json()).toEqual({ erro: "Você não está designado como fiscal deste contrato." });
      expect(inserirValores).not.toHaveBeenCalled();
      expect(excluir).not.toHaveBeenCalled();
      expect(registrarEvento).not.toHaveBeenCalled();
    });

    it("retorna 409 e bloqueia a apuração de medição aprovada", async () => {
      selecionar.mockResolvedValueOnce([{ ...medicaoEmEdicao, situacao: "aprovada" }]);

      const resposta = await chamar(metodo);
      expect(resposta.status).toBe(409);
      expect(await resposta.json()).toEqual({ erro: "A medição já foi aprovada: a apuração não pode mais ser alterada." });
      expect(inserirValores).not.toHaveBeenCalled();
      expect(excluir).not.toHaveBeenCalled();
      expect(registrarEvento).not.toHaveBeenCalled();
    });
  });

  it("PUT retorna 422 sem percentual informado", async () => {
    const resposta = await chamar("PUT", { corpo: { indicadorId: INDICADOR_ID } });
    expect(resposta.status).toBe(422);
  });

  it("PUT retorna 422 para percentual fora do intervalo", async () => {
    const resposta = await chamar("PUT", { corpo: { ...apuracao, percentualAtendido: 101 } });
    expect(resposta.status).toBe(422);
    expect(await resposta.json()).toEqual({ erro: "O percentual atendido deve estar entre 0 e 100." });
    semAcessoAoBanco();
  });

  it("DELETE retorna 422 para indicador inválido", async () => {
    const resposta = await chamar("DELETE", { consulta: "?indicador=uuid-invalido" });
    expect(resposta.status).toBe(422);
    semAcessoAoBanco();
  });

  it("GET calcula a glosa sugerida a partir dos indicadores apurados", async () => {
    const indicador = {
      id: INDICADOR_ID, nome: "Pontualidade", meta: "Entregar no prazo", peso: "1.00", ativo: true,
      faixas: [{ ate_percentual_atendido: 90, fator: 0.9 }, { ate_percentual_atendido: 100, fator: 1 }],
    };
    selecionar.mockResolvedValueOnce([{ contratoId: CONTRATO_ID, valorBruto: "1000.00" }])
      .mockReturnValueOnce({ orderBy: async () => [indicador] })
      .mockResolvedValueOnce([{ indicadorId: INDICADOR_ID, percentual: "87.50", observacao: null }]);

    const resposta = await chamar("GET");
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({
      linhas: [{
        indicadorId: INDICADOR_ID, nome: "Pontualidade", meta: "Entregar no prazo",
        peso: 1, apurado: true, percentualAtendido: 87.5, observacao: null, fator: 0.9,
      }],
      fatorGlobal: 0.9, valorMedidoCentavos: 100000, glosaSugeridaCentavos: 10000,
    });
    expect(registrarEvento).not.toHaveBeenCalled();
  });

  it.each([
    { anterior: [], status: 201, tipo: "criacao", de: null },
    { anterior: [{ percentual: "80.00" }], status: 200, tipo: "alteracao", de: 80 },
  ])("PUT permite ao fiscal designado gravar a apuração e audita $tipo", async ({ anterior, status, tipo, de }) => {
    vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "fiscal" });
    selecionar.mockResolvedValueOnce([medicaoEmEdicao])
      .mockResolvedValueOnce([{ fiscalId: sessao.usuarioId }])
      .mockResolvedValueOnce([{ id: INDICADOR_ID, ativo: true }])
      .mockResolvedValueOnce(anterior);
    retornarInsercao.mockResolvedValueOnce([{ id: APURACAO_ID }]);

    const resposta = await chamar("PUT");
    expect(resposta.status).toBe(status);
    expect(await resposta.json()).toEqual({ id: APURACAO_ID });
    expect(inserirValores).toHaveBeenCalledWith({
      organizacaoId: sessao.organizacaoId, medicaoId: ID, indicadorId: INDICADOR_ID,
      percentualAtendido: "87.50", observacao: "Entrega conferida.",
    });
    conferirEvento(tipo, { de, para: 87.5 });
  });

  it("DELETE exclui a apuração e audita a exclusão", async () => {
    selecionar.mockResolvedValueOnce([medicaoEmEdicao]);
    retornarExclusao.mockResolvedValueOnce([{ id: APURACAO_ID, percentual: "87.50" }]);

    const resposta = await chamar("DELETE");
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ ok: true });
    expect(excluir).toHaveBeenCalledWith(medicaoIndicador);
    conferirEvento("exclusao", { percentual: 87.5 });
  });
});
