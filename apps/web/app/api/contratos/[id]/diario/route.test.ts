import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { registrarEvento } from "@contratacao/db/auditoria";
import { comOrganizacao, type Tx } from "@contratacao/db/client";
import { contrato, diarioObra, diarioObraComplemento } from "@contratacao/db/schema";
import { exigirFiscalDesignado } from "@/lib/designacao";
import { getSessao, type Sessao } from "@/lib/sessao";
import { GET, POST } from "./route";
import { POST as POST_COMPLEMENTO } from "./[diarioId]/complemento/route";

vi.mock("@/lib/sessao", () => ({ getSessao: vi.fn() }));
vi.mock("@contratacao/db/client", () => ({ comOrganizacao: vi.fn() }));
vi.mock("@contratacao/db/auditoria", () => ({ registrarEvento: vi.fn() }));
vi.mock("@/lib/designacao", () => ({ exigirFiscalDesignado: vi.fn() }));

const ID = "10000000-0000-4000-8000-000000000001";
const DIARIO_ID = "10000000-0000-4000-8000-000000000004";
const sessao: Sessao = {
  usuarioId: "10000000-0000-4000-8000-000000000002",
  organizacaoId: "10000000-0000-4000-8000-000000000003",
  papel: "fiscal",
  sid: "sessao-de-teste",
};
const ORIGEM = "https://fiscalize.example";
const entrada = {
  data: "2026-05-02", clima: "impraticavel", efetivoProprio: 3, efetivoTerceiros: 2, servicosExecutados: "Equipe de prontidão",
};
const registro = { id: DIARIO_ID, ...entrada, criadoEm: new Date("2026-05-03T12:00:00Z") };
const complemento = { id: "complemento", diarioId: DIARIO_ID, texto: "Serviço retomado" };
const buscarContrato = vi.fn();
const buscarRegistro = vi.fn();
const inserir = vi.fn();
const conflito = vi.fn();
const criado = vi.fn();
const atualizar = vi.fn();
const atualizado = vi.fn();
const db = {
  select: (campos?: object) => ({
    from: (tabela: unknown) => ({
      where: () => {
        if (tabela === contrato) return buscarContrato();
        if (tabela === diarioObra) return campos ? buscarRegistro() : { orderBy: async () => [registro] };
        if (tabela === diarioObraComplemento) return { orderBy: async () => [complemento] };
        throw new Error("Tabela inesperada");
      },
    }),
  }),
  insert: (tabela: unknown) => ({
    values: (campos: unknown) => {
      inserir(tabela, campos);
      return { returning: criado, onConflictDoNothing: conflito };
    },
  }),
  update: (tabela: unknown) => ({
    set: (campos: unknown) => {
      atualizar(tabela, campos);
      return { where: () => ({ returning: atualizado }) };
    },
  }),
};

function chamar(acao: "listar" | "salvar" | "complementar", {
  id = ID, diarioId = DIARIO_ID, origem = ORIGEM, competencia = "2026-05",
  corpo = acao === "complementar" ? { texto: " Serviço retomado " } as unknown : entrada,
} = {}) {
  const sufixo = acao === "complementar" ? `/${diarioId}/complemento` : "";
  const url = new URL(`/api/contratos/${id}/diario${sufixo}`, ORIGEM);
  if (acao === "listar") url.searchParams.set("competencia", competencia);
  const request = new Request(url, {
    method: acao === "listar" ? "GET" : "POST",
    headers: { host: url.host, origin: origem, "content-type": "application/json" },
    body: acao === "listar" ? null : JSON.stringify(corpo),
  });
  const contexto = { params: Promise.resolve({ id, diarioId }) };
  if (acao === "listar") return GET(request, contexto);
  if (acao === "salvar") return POST(request, contexto);
  return POST_COMPLEMENTO(request, contexto);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("ORIGENS_PERMITIDAS", "");
  vi.mocked(getSessao).mockResolvedValue(sessao);
  vi.mocked(exigirFiscalDesignado).mockResolvedValue(null);
  vi.mocked(comOrganizacao).mockImplementation((_org, executar) => executar(db as unknown as Tx));
  buscarContrato.mockResolvedValue([{ numero: "OBRA-01" }]);
  buscarRegistro.mockResolvedValue([registro]);
  criado.mockResolvedValue([complemento]);
  conflito.mockReturnValue({ returning: async () => [registro] });
  atualizado.mockResolvedValue([registro]);
});
afterEach(() => vi.unstubAllEnvs());

describe("rotas do diário de obra", () => {
  it.each(["listar", "salvar", "complementar"] as const)("%s recusa fornecedor, leitor e fiscal sem designação", async (acao) => {
    for (const papel of ["fornecedor", "leitor"] as const) {
      vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel });
      expect((await chamar(acao)).status).toBe(403);
    }
    expect(comOrganizacao).not.toHaveBeenCalled();

    vi.mocked(getSessao).mockResolvedValue(sessao);
    vi.mocked(exigirFiscalDesignado).mockResolvedValue(new NextResponse(null, { status: 403 }));
    expect((await chamar(acao)).status).toBe(403);
    expect(exigirFiscalDesignado).toHaveBeenCalledWith(db, sessao, ID, true);
    expect(registrarEvento).not.toHaveBeenCalled();
  });

  it.each(["listar", "salvar", "complementar"] as const)("%s recusa UUID inválido e contrato indisponível", async (acao) => {
    expect((await chamar(acao, { id: "inválido" })).status).toBe(404);
    expect(comOrganizacao).not.toHaveBeenCalled();
    buscarContrato.mockResolvedValue([]);
    expect((await chamar(acao)).status).toBe(404);
    expect(inserir).not.toHaveBeenCalled();
  });

  it.each(["salvar", "complementar"] as const)("%s recusa origem distinta e corpo inválido", async (acao) => {
    expect((await chamar(acao, { origem: "https://outro.example" })).status).toBe(403);
    expect((await chamar(acao, { corpo: {} })).status).toBe(422);
    expect(comOrganizacao).not.toHaveBeenCalled();
  });

  it("lista os registros e complementos e calcula o resumo", async () => {
    expect((await chamar("listar", { competencia: "2026-13" })).status).toBe(422);
    const resposta = await chamar("listar");
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toMatchObject({
      competencia: "2026-05", registros: [{ ...entrada, complementos: [complemento] }],
      resumo: { diasRegistrados: 1, diasImpraticaveis: 1, efetivoMedio: 5 },
    });
  });

  it("cria e audita o registro na organização da sessão", async () => {
    vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "administrador" });
    expect((await chamar("salvar")).status).toBe(201);
    expect(comOrganizacao).toHaveBeenCalledWith(sessao.organizacaoId, expect.any(Function));
    expect(inserir).toHaveBeenCalledWith(diarioObra, {
      ...entrada, ocorrencias: null, equipamentos: null,
      organizacaoId: sessao.organizacaoId, contratoId: ID, autorId: sessao.usuarioId,
    });
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({
      tipo: "criacao", entidade: "diario_obra", entidadeId: DIARIO_ID, atorId: sessao.usuarioId,
    }), db);
  });

  it("recusa criação duplicada sem auditar", async () => {
    conflito.mockReturnValue({ returning: async () => [] });
    expect((await chamar("salvar")).status).toBe(409);
    expect(registrarEvento).not.toHaveBeenCalled();
  });

  it("edita o conteúdo preservando data e autor e audita a alteração", async () => {
    vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "controlador" });
    expect((await chamar("salvar", { corpo: { ...entrada, diarioId: DIARIO_ID } })).status).toBe(200);
    const { data: _data, ...campos } = entrada;
    expect(atualizar).toHaveBeenCalledWith(diarioObra, { ...campos, ocorrencias: null, equipamentos: null });
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({
      tipo: "alteracao", entidade: "diario_obra", entidadeId: DIARIO_ID,
    }), db);
  });

  it("responde com 409 quando o banco bloqueia edição após 48 horas", async () => {
    atualizado.mockResolvedValue([]);
    const resposta = await chamar("salvar", { corpo: { ...entrada, diarioId: DIARIO_ID } });
    expect(resposta.status).toBe(409);
    expect((await resposta.json()).erro).toContain("48 horas");
    expect(registrarEvento).not.toHaveBeenCalled();
  });

  it("recusa complemento para registro fora do contrato e permite complementar registro fechado", async () => {
    expect((await chamar("complementar", { diarioId: "inválido" })).status).toBe(404);
    buscarRegistro.mockResolvedValueOnce([]);
    expect((await chamar("complementar")).status).toBe(404);
    expect(inserir).not.toHaveBeenCalled();

    expect((await chamar("complementar")).status).toBe(201);
    expect(inserir).toHaveBeenCalledWith(diarioObraComplemento, {
      organizacaoId: sessao.organizacaoId, diarioId: DIARIO_ID, texto: "Serviço retomado", autorId: sessao.usuarioId,
    });
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({
      tipo: "criacao", entidade: "diario_obra_complemento", entidadeId: complemento.id,
      payload: { contratoId: ID, diarioId: DIARIO_ID },
    }), db);
  });
});
