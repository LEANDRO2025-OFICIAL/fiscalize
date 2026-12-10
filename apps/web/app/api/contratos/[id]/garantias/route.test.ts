import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registrarEvento } from "@contratacao/db/auditoria";
import { comOrganizacao, type Tx } from "@contratacao/db/client";
import { getSessao, type Sessao } from "@/lib/sessao";
import { contratoGarantia } from "@contratacao/db/schema";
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
const GARANTIA_ID = "10000000-0000-4000-8000-000000000004";
const garantia = {
  modalidade: "seguro_garantia",
  valor: "1.250,50",
  inicio: "2027-01-01",
  vencimento: "2027-12-31",
};
const garantiaGravada = {
  modalidade: garantia.modalidade, valorCentavos: 125050,
  inicio: garantia.inicio, vencimento: garantia.vencimento,
};

const selecionar = vi.fn();
const retornarInsercao = vi.fn();
const inserirValores = vi.fn(() => ({ returning: retornarInsercao }));
const atualizarValores = vi.fn(() => ({ where: async () => undefined }));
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
const corpos: Partial<Record<Metodo, object>> = { POST: garantia, PATCH: { situacao: "liberada" } };

function chamar(metodo: Metodo, {
  id = ID,
  origem = ORIGEM,
  consulta = metodo === "DELETE" || metodo === "PATCH" ? `?garantia=${GARANTIA_ID}` : "",
  corpo = corpos[metodo],
} = {}) {
  const url = new URL(`/api/contratos/${id}/garantias${consulta}`, ORIGEM);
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
    tipo, entidade: "contrato_garantia", entidadeId: GARANTIA_ID, payload,
  }, db);
}

describe("garantias do contrato", () => {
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

  it("POST retorna 422 para valor inválido", async () => {
    const resposta = await chamar("POST", { corpo: { ...garantia, valor: 0 } });
    expect(resposta.status).toBe(422);
    expect(await resposta.json()).toEqual({ erro: "Informe um valor maior que zero." });
    semAcessoAoBanco();
  });

  it("PATCH retorna 422 para situação inválida", async () => {
    const resposta = await chamar("PATCH", { corpo: { situacao: "invalida" } });
    expect(resposta.status).toBe(422);
    expect(await resposta.json()).toEqual({ erro: "Situação inválida." });
    semAcessoAoBanco();
  });

  it("DELETE retorna 422 para garantia inválida", async () => {
    const resposta = await chamar("DELETE", { consulta: "?garantia=uuid-invalido" });
    expect(resposta.status).toBe(422);
    semAcessoAoBanco();
  });

  it("GET lista os registros do contrato", async () => {
    const garantias = [{
      id: GARANTIA_ID, ...garantiaGravada, situacao: "vigente", emissor: null, numeroDocumento: null,
    }];
    selecionar.mockResolvedValueOnce([{ id: ID }]).mockReturnValueOnce({ orderBy: async () => garantias });
    const resposta = await chamar("GET");
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ garantias });
    expect(registrarEvento).not.toHaveBeenCalled();
  });

  it("POST cadastra a garantia em centavos e audita a criação", async () => {
    selecionar.mockResolvedValueOnce([{ id: ID }]);
    retornarInsercao.mockResolvedValueOnce([{ id: GARANTIA_ID }]);

    const resposta = await chamar("POST");
    expect(resposta.status).toBe(201);
    expect(await resposta.json()).toEqual({ id: GARANTIA_ID });
    expect(inserirValores).toHaveBeenCalledWith({
      ...garantiaGravada, contratoId: ID, organizacaoId: sessao.organizacaoId,
      emissor: null, numeroDocumento: null,
    });
    conferirEvento("criacao", { contratoId: ID, ...garantiaGravada });
  });

  it("PATCH muda a situação da garantia e audita a alteração", async () => {
    selecionar.mockResolvedValueOnce([{ situacao: "vigente" }]);

    const resposta = await chamar("PATCH");
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ ok: true });
    expect(atualizarValores).toHaveBeenCalledWith({ situacao: "liberada" });
    conferirEvento("alteracao", { contratoId: ID, de: "vigente", para: "liberada" });
  });

  it("DELETE remove a garantia e audita a exclusão", async () => {
    const { modalidade, valorCentavos } = garantiaGravada;
    retornarExclusao.mockResolvedValueOnce([{ id: GARANTIA_ID, modalidade, valorCentavos }]);

    const resposta = await chamar("DELETE");
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ ok: true });
    expect(excluir).toHaveBeenCalledWith(contratoGarantia);
    conferirEvento("exclusao", { contratoId: ID, modalidade, valorCentavos });
  });
});
