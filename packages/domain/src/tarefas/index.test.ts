import { describe, expect, it } from "vitest";
import { contarCriticas, contratosVisiveis, fiscalVeContrato, montarTarefas, type ContratoTarefas, type DadosTarefas } from "./index";

const HOJE = "2026-12-10";
const c = (id: string, extra: Partial<ContratoTarefas> = {}): ContratoTarefas => ({ id, numero: `N-${id}`, situacao: "vigente", fiscalId: null, equipeUsuarioIds: [], indicadoresAtivos: 0, ...extra });
const vazio: DadosTarefas = { contratos: [], medicoes: [], recebimentos: [], obrigacoes: [], ocorrencias: [], garantias: [], penalidades: [] };
const dados = (d: Partial<DadosTarefas>): DadosTarefas => ({ ...vazio, ...d });
const admin = { id: "u-adm", papel: "administrador" as const };
const fiscal = { id: "u-fis", papel: "fiscal" as const };

describe("escopo", () => {
  it("fiscal: designado por fiscalId, por equipe, sem designação; outro fiscal não", () => {
    expect(fiscalVeContrato(c("1", { fiscalId: "u-fis" }), "u-fis")).toBe(true);
    expect(fiscalVeContrato(c("2", { fiscalId: "outro", equipeUsuarioIds: ["u-fis"] }), "u-fis")).toBe(true);
    expect(fiscalVeContrato(c("3"), "u-fis")).toBe(true);
    expect(fiscalVeContrato(c("4", { equipeUsuarioIds: [null] }), "u-fis")).toBe(true);
    expect(fiscalVeContrato(c("5", { fiscalId: "outro" }), "u-fis")).toBe(false);
    expect(fiscalVeContrato(c("6", { equipeUsuarioIds: ["outro"] }), "u-fis")).toBe(false);
  });
  it("papéis", () => {
    const cs = [c("1", { fiscalId: "outro" }), c("2", { fiscalId: "u-fis" })];
    expect(contratosVisiveis(cs, admin)).toHaveLength(2);
    expect(contratosVisiveis(cs, { id: "x", papel: "controlador" })).toHaveLength(2);
    expect(contratosVisiveis(cs, fiscal).map((x) => x.id)).toEqual(["2"]);
    expect(contratosVisiveis(cs, { id: "x", papel: "fornecedor" })).toEqual([]);
    expect(montarTarefas(dados({ contratos: cs, recebimentos: [{ id: "r", contratoId: "2", data: HOJE, situacao: "pendente" }] }), { id: "x", papel: "fornecedor" }, HOJE)).toEqual([]);
  });
  it("fiscal não vê tarefa de contrato alheio", () => {
    const d = dados({ contratos: [c("1", { fiscalId: "outro" }), c("2", { fiscalId: "u-fis" })], recebimentos: [{ id: "a", contratoId: "1", data: HOJE, situacao: "pendente" }, { id: "b", contratoId: "2", data: HOJE, situacao: "pendente" }] });
    expect(montarTarefas(d, fiscal, HOJE).map((t) => t.contratoId)).toEqual(["2"]);
    expect(montarTarefas(d, admin, HOJE)).toHaveLength(2);
  });
});

describe("fontes", () => {
  it("medição submetida: admin decide, fiscal acompanha; rascunho não gera", () => {
    const d = dados({ contratos: [c("1")], medicoes: [
      { id: "m1", contratoId: "1", numero: 3, competencia: "2026-11-01", situacao: "submetida", indicadoresApurados: 0 },
      { id: "m2", contratoId: "1", numero: 4, competencia: "2026-12-01", situacao: "rascunho", indicadoresApurados: 0 },
    ] });
    const a = montarTarefas(d, admin, HOJE);
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ tipo: "medicao_decidir", nivel: "atencao", link: "/medicoes/m1", contratoNumero: "N-1" });
    expect(montarTarefas(d, fiscal, HOJE)[0]).toMatchObject({ tipo: "medicao_acompanhar", nivel: "info" });
  });
  it("recebimento: só pendente; vencido é crítico", () => {
    const d = dados({ contratos: [c("1")], recebimentos: [
      { id: "a", contratoId: "1", data: "2026-12-01", situacao: "pendente" },
      { id: "b", contratoId: "1", data: "2026-12-20", situacao: "pendente" },
      { id: "c", contratoId: "1", data: "2026-12-01", situacao: "conforme" },
    ] });
    const t = montarTarefas(d, admin, HOJE);
    expect(t.map((x) => x.nivel)).toEqual(["critico", "atencao"]);
  });
  it("obrigação: janela de 15 dias, vencida crítica", () => {
    const d = dados({ contratos: [c("1")], obrigacoes: [
      { id: "a", contratoId: "1", descricao: "Vencida", dataLimite: "2026-12-05" },
      { id: "b", contratoId: "1", descricao: "No limite", dataLimite: "2026-12-25" },
      { id: "c", contratoId: "1", descricao: "Fora", dataLimite: "2026-12-26" },
      { id: "d", contratoId: "1", descricao: "Sem data", dataLimite: null },
    ] });
    const t = montarTarefas(d, admin, HOJE);
    expect(t.map((x) => [x.descricao.split(" (")[0], x.nivel])).toEqual([["Vencida", "critico"], ["No limite", "info"]]);
  });
  it("ocorrência aberta: resolvida fica de fora; prazo vencido ou gravidade alta é crítica", () => {
    const base = { contratoId: "1", tipo: "atraso", descricao: "Algo", criadoEm: "2026-12-02" };
    const d = dados({ contratos: [c("1")], ocorrencias: [
      { ...base, id: "a", gravidade: "baixa", prazo: null, status: "aberta" },
      { ...base, id: "b", gravidade: "baixa", prazo: "2026-12-01", status: "aberta" },
      { ...base, id: "c", gravidade: "alta", prazo: null, status: "aberta" },
      { ...base, id: "d", gravidade: "alta", prazo: null, status: "resolvida" },
    ] });
    const t = montarTarefas(d, admin, HOJE);
    expect(t).toHaveLength(3);
    expect(t.filter((x) => x.nivel === "critico")).toHaveLength(2);
    expect(t[0]!.prazo).toBe("2026-12-01");
  });
  it("IMR: medição não aprovada com indicador ativo e apuração incompleta", () => {
    const m = (id: string, situacao: string, apurados: number) => ({ id, contratoId: "1", numero: 1, competencia: "2026-11-01", situacao, indicadoresApurados: apurados });
    const d = dados({ contratos: [c("1", { indicadoresAtivos: 2 }), c("2")], medicoes: [m("a", "rascunho", 1), m("b", "aprovada", 0), m("c", "rascunho", 2), { ...m("d", "rascunho", 0), contratoId: "2" }] });
    const t = montarTarefas(d, admin, HOJE);
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ tipo: "apuracao_imr", nivel: "info", link: "/medicoes/a" });
    expect(t[0]!.descricao).toContain("1 indicador pendente");
  });
  it("garantia vigente: 30 dias, fora da janela some, encerrado some", () => {
    const d = dados({ contratos: [c("1"), c("2", { situacao: "encerrado" })], garantias: [
      { id: "a", contratoId: "1", vencimento: "2026-12-15" },
      { id: "b", contratoId: "1", vencimento: "2026-12-30" },
      { id: "c", contratoId: "1", vencimento: "2027-01-10" },
      { id: "d", contratoId: "1", vencimento: "2026-12-12", situacao: "liberada" },
      { id: "e", contratoId: "2", vencimento: "2026-12-12" },
    ] });
    expect(montarTarefas(d, admin, HOJE).map((x) => x.nivel)).toEqual(["critico", "atencao"]);
  });
  it("penalidade: só sugerida ou aprovada com prazo", () => {
    const d = dados({ contratos: [c("1")], penalidades: [
      { id: "a", contratoId: "1", tipo: "multa", prazoResposta: "2026-12-08", situacao: "sugerida" },
      { id: "b", contratoId: "1", tipo: "multa", prazoResposta: "2026-12-12", situacao: "aprovada" },
      { id: "c", contratoId: "1", tipo: "multa", prazoResposta: "2026-12-12", situacao: "cumprida" },
      { id: "d", contratoId: "1", tipo: "multa", prazoResposta: null, situacao: "sugerida" },
    ] });
    expect(montarTarefas(d, admin, HOJE).map((x) => [x.nivel, x.link])).toEqual([["critico", "/contratos/1/penalidades"], ["atencao", "/contratos/1/penalidades"]]);
  });
});

describe("ordem e contagem", () => {
  it("ordena por prazo e conta críticas", () => {
    const d = dados({ contratos: [c("1")],
      recebimentos: [{ id: "r", contratoId: "1", data: "2026-12-20", situacao: "pendente" }],
      penalidades: [{ id: "p", contratoId: "1", tipo: "multa", prazoResposta: "2026-12-09", situacao: "sugerida" }],
      obrigacoes: [{ id: "o", contratoId: "1", descricao: "X", dataLimite: "2026-12-12" }] });
    const t = montarTarefas(d, admin, HOJE);
    expect(t.map((x) => x.prazo)).toEqual(["2026-12-09", "2026-12-12", "2026-12-20"]);
    expect(contarCriticas(t)).toBe(1);
  });
});
