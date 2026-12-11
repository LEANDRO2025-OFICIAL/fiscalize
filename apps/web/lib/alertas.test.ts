import { describe, expect, it } from "vitest";
import { montarAlertas, type DadosAlertas } from "./alertas";

const HOJE = "2026-06-15";
const vazio: DadosAlertas = { prazos: [], medicoesSubmetidas: [], contratos: [], aditivos: [] };
const prazo = (id: string, data: string) => ({ origem: "obrigacao" as const, id, titulo: `Prazo ${id}`, data, href: `/x/${id}` });
const contrato = (o: Partial<DadosAlertas["contratos"][number]> = {}) => ({ id: "c1", numero: "01/2026", valorGlobal: 1000, dataAssinatura: "2026-01-01", dataFim: "2028-01-01", categoria: "bens", situacao: "vigente", ...o });

describe("montarAlertas", () => {
  it("sem dados, sem alertas", () => expect(montarAlertas(vazio, HOJE)).toEqual([]));

  it("classifica prazos: vencido e hoje críticos, 7 dias atenção, 8+ dias fora", () => {
    const r = montarAlertas({ ...vazio, prazos: [prazo("a", "2026-06-10"), prazo("b", HOJE), prazo("c", "2026-06-22"), prazo("d", "2026-06-23")] }, HOJE);
    expect(r.map((x) => [x.nivel, x.titulo])).toEqual([
      ["critico", "Prazo a. Vencido há 5 dias"],
      ["critico", "Prazo b. Vence hoje"],
      ["atencao", "Prazo c. Vence em 7 dias"],
    ]);
  });

  it("medição submetida é atenção", () => {
    const r = montarAlertas({ ...vazio, medicoesSubmetidas: [{ id: "m", contratoNumero: "01/2026", numero: 3, competencia: "2026-05-01" }] }, HOJE);
    expect(r).toMatchObject([{ nivel: "atencao", origem: "medicao", href: "/medicoes" }]);
  });

  it("aditivos: excedido crítico, >=80% atenção, abaixo disso nada", () => {
    const base = { ...vazio, contratos: [contrato()] };
    const com = (valor: number) => montarAlertas({ ...base, aditivos: [{ contratoId: "c1", tipo: "acrescimo", valor }] }, HOJE);
    expect(com(300)[0]).toMatchObject({ nivel: "critico", origem: "aditivo" });
    expect(com(200)[0]).toMatchObject({ nivel: "atencao", origem: "aditivo" });
    expect(com(100)).toEqual([]);
  });

  it("mostra o termo como marco recente e a nova vigência como prazo do contrato", () => {
    const href = "/contratos/c1/aditivos#aditivo-a1";
    const r = montarAlertas({
      ...vazio,
      contratos: [contrato({ dataFim: "2026-06-10" })],
      prazos: [
        { origem: "aditivo", id: "a1", titulo: "Aditivo nº 1 formalizado", data: "2026-06-13", href },
        { origem: "aditivo", id: "a0", titulo: "Aditivo anterior", data: "2026-06-01", href },
        { origem: "contrato", id: "c1", titulo: "Fim da vigência pelo aditivo nº 1", data: "2026-06-22", href },
      ],
      garantias: [{ contratoId: "c1", vencimento: "2026-06-20" }],
    }, HOJE);
    expect(r).toMatchObject([
      { origem: "aditivo", nivel: "atencao", titulo: "Aditivo nº 1 formalizado" },
      { origem: "garantia_cobertura", nivel: "atencao" },
      { origem: "contrato", nivel: "atencao", titulo: "Fim da vigência pelo aditivo nº 1. Vence em 7 dias" },
    ]);
  });

  it("contrato encerrado não gera alerta de aditivo nem de prorrogação", () => {
    const r = montarAlertas({ ...vazio, contratos: [contrato({ situacao: "encerrado", categoria: "servico", dataFim: "2026-07-01" })], aditivos: [{ contratoId: "c1", tipo: "acrescimo", valor: 900 }] }, HOJE);
    expect(r).toEqual([]);
  });

  it("prorrogação urgente só para contínuo vigente entre 8 e 60 dias", () => {
    const de = (dataFim: string, categoria = "servico") => montarAlertas({ ...vazio, contratos: [contrato({ dataFim, categoria })] }, HOJE);
    expect(de("2026-08-14")).toMatchObject([{ nivel: "atencao", origem: "prorrogacao" }]); // 60 dias
    expect(de("2026-08-15")).toEqual([]); // 61 dias
    expect(de("2026-06-20")).toEqual([]); // até 7 dias é da agenda
    expect(de("2026-08-01", "bens")).toEqual([]);
  });

  it("contínuo informado vale sobre a categoria; a marca \"presumido; confira\" só aparece sem a informação", () => {
    const um = (o: Partial<DadosAlertas["contratos"][number]>) => montarAlertas({ ...vazio, contratos: [contrato({ dataFim: "2026-08-01", ...o })] }, HOJE);
    expect(um({ categoria: "bens", continuo: true })[0]?.titulo).toMatch(/\(contínuo\): prorrogação urgente/);
    expect(um({ categoria: "servico", continuo: false })).toEqual([]);
    expect(um({ categoria: "servico", continuo: null })[0]?.titulo).toMatch(/contínuo, presumido; confira/);
    expect(um({ categoria: "bens", continuo: null })).toEqual([]);
  });

  it("reforma do cadastro eleva o teto de acréscimos para 50%", () => {
    const com = (reforma: boolean) => montarAlertas({ ...vazio, contratos: [contrato({ reforma })], aditivos: [{ contratoId: "c1", tipo: "acrescimo", valor: 300 }] }, HOJE);
    expect(com(false)[0]).toMatchObject({ nivel: "critico", origem: "aditivo" });
    expect(com(true)).toEqual([]);
  });

  it("ordena crítico primeiro, depois por data, e limita a 50", () => {
    const r = montarAlertas({ ...vazio, prazos: [prazo("p7", "2026-06-16"), prazo("v2", "2026-06-12"), prazo("v1", "2026-06-01")] }, HOJE);
    expect(r.map((x) => x.href)).toEqual(["/x/v1", "/x/v2", "/x/p7"]);
    const muitos = Array.from({ length: 80 }, (_, i) => prazo(`n${i}`, "2026-06-01"));
    expect(montarAlertas({ ...vazio, prazos: muitos }, HOJE)).toHaveLength(50);
  });

  it("garantia vigente que vence antes do fim do contrato gera atenção; encerrado ou cobertura completa, não", () => {
    const base = { ...vazio, contratos: [contrato({ dataFim: "2028-01-01" })] };
    expect(montarAlertas({ ...base, garantias: [{ contratoId: "c1", vencimento: "2027-06-01" }] }, HOJE)).toMatchObject([{ nivel: "atencao", origem: "garantia_cobertura", titulo: "Contrato 01/2026: garantia vence antes do fim do contrato" }]);
    // a de vencimento mais tardio é a que vale
    expect(montarAlertas({ ...base, garantias: [{ contratoId: "c1", vencimento: "2027-06-01" }, { contratoId: "c1", vencimento: "2028-01-01" }] }, HOJE)).toEqual([]);
    expect(montarAlertas({ ...base, contratos: [contrato({ situacao: "encerrado" })], garantias: [{ contratoId: "c1", vencimento: "2027-06-01" }] }, HOJE)).toEqual([]);
  });

  it("vencimento de garantia vigente (via agenda) vira alerta crítico quando vencida", () => {
    const g = { origem: "garantia" as const, id: "g1", titulo: "Vencimento da garantia contratual (contrato 01/2026)", data: "2026-06-10", href: "/contratos/c1#garantia" };
    expect(montarAlertas({ ...vazio, prazos: [g] }, HOJE)).toMatchObject([{ nivel: "critico", origem: "garantia" }]);
  });

  it("riscos abertos: crítico vira crítico, alto vira atenção, médio, mitigado e contrato encerrado ficam fora", () => {
    const r = (probabilidade: number, impacto: number, situacao = "aberto", descricao = "R") => ({ contratoId: "c1", descricao, probabilidade, impacto, situacao });
    const com = (riscos: NonNullable<DadosAlertas["riscos"]>, c = contrato()) => montarAlertas({ ...vazio, contratos: [c], riscos }, HOJE);
    expect(com([r(5, 5)])).toMatchObject([{ nivel: "critico", origem: "risco_contrato", href: "/contratos/c1#riscos", titulo: "Contrato 01/2026: risco crítico em aberto (R)" }]);
    expect(com([r(2, 5)])).toMatchObject([{ nivel: "atencao", origem: "risco_contrato", titulo: "Contrato 01/2026: risco alto em aberto (R)" }]);
    expect(com([r(3, 3), r(5, 5, "mitigado"), r(5, 5, "encerrado")])).toEqual([]);
    expect(com([r(5, 5)], contrato({ situacao: "encerrado" }))).toEqual([]);
    expect(com([r(5, 5, "aberto", "x".repeat(100))])[0]!.titulo).toContain("...");
  });
});

describe("alerta de cronograma", () => {
  const base: DadosAlertas = {
    ...vazio,
    contratos: [contrato()],
    previsoesCronograma: [
      { contratoId: "c1", competencia: "2026-05", percentualFisicoPrevisto: "40", valorPrevisto: "400" },
      { contratoId: "c1", competencia: "2026-06", percentualFisicoPrevisto: "30", valorPrevisto: "300" },
      { contratoId: "c1", competencia: "2026-07", percentualFisicoPrevisto: "30", valorPrevisto: "300" },
    ],
  };

  it("inclui apenas o último ponto fechado com atraso maior que 10 p.p.", () => {
    const medicao = { contratoId: "c1", competencia: "2026-05-01", situacao: "aprovada", valorLiquido: "299.90" };
    expect(montarAlertas({ ...base, medicoesCronograma: [medicao] }, HOJE)).toMatchObject([
      { origem: "cronograma", href: "/contratos/c1#cronograma", data: "2026-05-01", nivel: "atencao" },
    ]);
    expect(montarAlertas({ ...base, medicoesCronograma: [{ ...medicao, valorLiquido: "300" }] }, HOJE)).toEqual([]);
    expect(montarAlertas(base, "2026-05-31")).toEqual([]);
    expect(montarAlertas({ ...base, contratos: [contrato({ situacao: "encerrado" })] }, HOJE)).toEqual([]);
  });

  it("encerra o alerta se uma medição posterior compensar o atraso", () => {
    const medicoesCronograma = [{ contratoId: "c1", competencia: "2026-06-01", situacao: "aprovada", valorLiquido: "700" }];
    expect(montarAlertas({ ...base, medicoesCronograma }, "2026-07-01")).toEqual([]);
  });
});

it("sinaliza a anualidade completada como atenção a partir do próprio dia", () => {
  const titulo = "Anualidade de reajuste completada no contrato 01/2024";
  const prazos = [{ origem: "reajuste" as const, id: "c1", titulo, data: "2026-06-01", href: "/contratos/c1#reajuste" }];
  expect(montarAlertas({ ...vazio, prazos }, "2026-05-31")).toEqual([]);
  for (const data of ["2026-06-01", "2026-06-04"]) {
    expect(montarAlertas({ ...vazio, prazos }, data)).toEqual([
      { nivel: "atencao", origem: "reajuste", titulo, data: prazos[0]!.data, href: prazos[0]!.href },
    ]);
  }
});
