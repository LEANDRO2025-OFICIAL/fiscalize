import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { registrarEvento } from "@contratacao/db/auditoria";
import { comOrganizacao, type Tx } from "@contratacao/db/client";
import { contrato, aditivo } from "@contratacao/db/schema";
import { exigirFiscalDesignado } from "@/lib/designacao";
import { getSessao, type Sessao } from "@/lib/sessao";
import { GET, POST } from "./route";
import { GET as MINUTA } from "./[aditivoId]/minuta/route";

vi.mock("@/lib/sessao", () => ({ getSessao: vi.fn() }));
vi.mock("@contratacao/db/client", () => ({ comOrganizacao: vi.fn() }));
vi.mock("@contratacao/db/auditoria", () => ({ registrarEvento: vi.fn() }));
vi.mock("@/lib/designacao", () => ({ exigirFiscalDesignado: vi.fn() }));

const id = "10000000-0000-4000-8000-000000000001";
const aditivoId = "10000000-0000-4000-8000-000000000004";
const sessao: Sessao = {
  usuarioId: "10000000-0000-4000-8000-000000000002",
  organizacaoId: "10000000-0000-4000-8000-000000000003",
  papel: "fiscal", sid: "sessao-de-teste",
};
const c = { id, numero: "01/2024", objeto: "Serviço fictício", fornecedorNome: "Contratada fictícia", valorGlobal: "1000", dataAssinatura: "2024-06-01", dataFim: "2026-06-01" };
const entrada = {
  tipo: "prazo_e_valor", justificativa: "Justificativa fictícia", situacao: "proposto",
  acrescimoCentavos: 20_000, supressaoCentavos: 5000, novaDataFim: "2027-06-01",
};
const legado = { id: "historico", numero: 7, tipo: "acrescimo", valor: "100.00" };
const proposta = { ...entrada, id: aditivoId, numero: 8, objeto: entrada.justificativa, vigenciaFim: entrada.novaDataFim };

const buscarContrato = vi.fn();
const buscarAditivos = vi.fn();
const buscarMinuta = vi.fn();
const travarContrato = vi.fn();
const inserir = vi.fn();
const inserirRetorno = vi.fn();
const db = {
  select: (campos?: object) => ({
    from: (tabela: unknown) => {
      if (tabela === contrato) return {
        where: () => Object.assign(Promise.resolve(buscarContrato()), { for: travarContrato }),
      };
      if (campos) return { innerJoin: () => ({ where: buscarMinuta }) };
      return { where: () => ({ orderBy: buscarAditivos }) };
    },
  }),
  insert: (tabela: unknown) => ({
    values: (campos: unknown) => {
      inserir(tabela, campos);
      return { onConflictDoNothing: () => ({ returning: inserirRetorno }) };
    },
  }),
};

const origem = "https://fiscalize.example";
function chamar(acao: "post" | "listar" | "minuta", {
  contratoId = id, registroId = aditivoId, origemPost = origem, corpo = entrada as unknown, formato = "md",
} = {}) {
  const caminho = `/api/contratos/${contratoId}/aditivos`;
  const contexto = { params: Promise.resolve({ id: contratoId, aditivoId: registroId }) };
  if (acao === "minuta") return MINUTA(new Request(`${origem}${caminho}/${registroId}/minuta?formato=${formato}`), contexto);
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
  travarContrato.mockImplementation(buscarContrato);
  buscarAditivos.mockReturnValue([legado]);
  buscarMinuta.mockReturnValue([{ aditivo: proposta, contratante: "Órgão fictício" }]);
  inserirRetorno.mockResolvedValue([{ id: aditivoId }]);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("rotas de aditivos", () => {
  it.each(["post", "listar", "minuta"] as const)("%s exige papel de gestão e designação do fiscal", async (acao) => {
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

  it.each(["post", "listar", "minuta"] as const)("%s recusa contrato inválido ou fora do órgão", async (acao) => {
    expect((await chamar(acao, { contratoId: "inválido" })).status).toBe(404);
    expect(comOrganizacao).not.toHaveBeenCalled();
    buscarContrato.mockReturnValue([]);
    expect((await chamar(acao)).status).toBe(404);
    expect(comOrganizacao).toHaveBeenCalledWith(sessao.organizacaoId, expect.any(Function));
  });

  it("recusa outra origem, data impossível, valores fracionários e tipo incoerente", async () => {
    expect((await chamar("post", { origemPost: "https://outro.example" })).status).toBe(403);
    expect(comOrganizacao).not.toHaveBeenCalled();
    for (const invalido of [
      { novaDataFim: "2027-02-29" }, { acrescimoCentavos: 22.5 }, { supressaoCentavos: -1 }, { tipo: "prazo" },
      { dataAssinatura: "2025-05-01" }, { situacao: "formalizado" }, { justificativa: {} },
    ]) {
      expect((await chamar("post", { corpo: { ...entrada, ...invalido } })).status).toBe(422);
    }
    expect(inserir).not.toHaveBeenCalled();
  });

  it("simula, soma acréscimos e supressões e avisa sem bloquear o registro", async () => {
    const simulacao = await chamar("post", { corpo: { ...entrada, acao: "simular" } });
    expect(simulacao.status).toBe(200);
    const { calculo, numero, alerta, previa, vigenciaResultante } = await simulacao.json();
    expect({ numero, vigenciaResultante }).toEqual({ numero: 8, vigenciaResultante: c.dataFim });
    expect(calculo).toMatchObject({ acrescimos: 300, supressoes: 50, situacaoAcrescimo: "excedido" });
    expect(alerta).toContain("limite de 25%");
    expect(travarContrato).not.toHaveBeenCalled();
    expect(inserir).not.toHaveBeenCalled();
    expect(registrarEvento).not.toHaveBeenCalled();

    expect((await chamar("post", { corpo: { ...entrada, previa: "{}" } })).status).toBe(409);
    expect(inserir).not.toHaveBeenCalled();
    const resposta = await chamar("post", { corpo: { ...entrada, previa } });
    expect(resposta.status).toBe(201);
    expect(await resposta.json()).toMatchObject({ id: aditivoId, numero, alerta });
    expect(travarContrato).toHaveBeenCalledWith("update");
    expect(inserir).toHaveBeenCalledWith(aditivo, expect.objectContaining({
      numero: 8, vigenciaFim: entrada.novaDataFim, organizacaoId: sessao.organizacaoId, contratoId: id, criadoPorId: sessao.usuarioId,
    }));
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({ entidade: "aditivo", entidadeId: aditivoId }), db);
  });

  it("formaliza a proposta no mesmo número, atualiza a vigência e conserva apenas um impacto no limite", async () => {
    buscarAditivos.mockReturnValue([legado, proposta]);
    const corpo = { propostaId: aditivoId, dataAssinatura: "2025-06-01" };
    const resposta = await chamar("post", { corpo });
    expect(resposta.status).toBe(201);
    expect(await resposta.json()).toMatchObject({
      numero: 8, vigenciaResultante: "2027-06-01", calculo: { acrescimos: 300, supressoes: 50 },
    });
    expect(inserir).toHaveBeenCalledWith(aditivo, expect.objectContaining({ propostaId: aditivoId, situacao: "formalizado", dataAssinatura: "2025-06-01" }));
    const formalizado = { ...proposta, id: c.id, propostaId: aditivoId, situacao: "formalizado" };
    buscarAditivos.mockReturnValue([legado, proposta, formalizado]);
    expect(await (await chamar("listar")).json()).toEqual({ dataFim: "2027-06-01", aditivos: [legado, formalizado] });
    expect((await chamar("post", { corpo })).status).toBe(404);
  });

  it("recusa conflito de inserção sem duplicar a auditoria", async () => {
    inserirRetorno.mockResolvedValue([]);
    expect((await chamar("post")).status).toBe(409);
    expect(registrarEvento).not.toHaveBeenCalled();
  });

  it("serve a minuta em Markdown e Word e valida formato e vínculo", async () => {
    const md = await chamar("minuta");
    expect(md.headers.get("content-type")).toContain("text/markdown");
    const texto = await md.text();
    expect(texto).toContain("Minuta de termo aditivo");
    expect(texto).toContain("[PREENCHER referência legal a conferir]");
    expect(texto).toContain("01/06/2027");
    expect(texto).toContain("R$ 200,00");
    expect(texto).not.toMatch(/assinatura|art\./i);
    const word = await chamar("minuta", { formato: "docx" });
    expect(word.status).toBe(200);
    expect(word.headers.get("content-type")).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    expect(word.headers.get("content-disposition")).toContain(".docx");
    expect([...new Uint8Array(await word.arrayBuffer()).slice(0, 4)]).toEqual([0x50, 0x4b, 3, 4]);
    expect((await chamar("minuta", { formato: "pdf" })).status).toBe(422);
    expect((await chamar("minuta", { registroId: "inválido" })).status).toBe(404);
    buscarMinuta.mockReturnValue([]);
    expect((await chamar("minuta")).status).toBe(404);
  });
});
