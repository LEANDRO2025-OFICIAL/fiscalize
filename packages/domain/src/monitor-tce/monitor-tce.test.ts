import { describe, it, expect } from "vitest";
import {
  calcularSituacao, exportarCsv, extrairItensDeDeliberacao, extrairPrazo, extrairResponsavel,
  numeroPorExtenso, painel, planoDeAcao, somarDiasUteis, somarDias,
} from "./index";
import type { Determinacao } from "./index";
import { demo } from "./demo";

const base = { tribunal: "TCE-MS", processo: "P1", deliberacao: "Acórdão 1/2026", dataCiencia: "2026-10-15" } as const;
const mk = (p: Partial<Determinacao> = {}): Determinacao => ({
  id: "x", tribunal: "TCU", processo: "P", deliberacao: "A", dataCiencia: "2026-12-01", prazoDias: 30,
  tipo: "determinacao", texto: "t", status: "pendente", evidencias: [], ...p,
});

describe("numeroPorExtenso", () => {
  it.each([["trinta", 30], ["trinta e cinco", 35], ["cento e oitenta", 180], ["cem", 100], ["quinze", 15], ["quarenta e cinco", 45], ["vinte", 20], ["12", 12], ["Sessenta", 60]])("%s", (t, n) => {
    expect(numeroPorExtenso(t)).toBe(n);
  });
  it("desconhecido", () => expect(numeroPorExtenso("abacaxi")).toBeNull());
});

describe("extrairPrazo", () => {
  it("número e extenso", () => expect(extrairPrazo("no prazo de 30 (trinta) dias")).toEqual({ dias: 30, uteis: false }));
  it("extenso puro", () => expect(extrairPrazo("no prazo de sessenta dias")).toEqual({ dias: 60, uteis: false }));
  it("dias úteis", () => expect(extrairPrazo("no prazo de quinze dias úteis")).toEqual({ dias: 15, uteis: true }));
  it("em até", () => expect(extrairPrazo("em até cento e oitenta dias")).toEqual({ dias: 180, uteis: false }));
  it("prazo máximo", () => expect(extrairPrazo("no prazo máximo de 10 dias")?.dias).toBe(10));
  it("sem prazo", () => expect(extrairPrazo("adote medidas")).toBeNull());
});

describe("extrairResponsavel", () => {
  it("secretaria", () => expect(extrairResponsavel("determinar à Secretaria Municipal de Saúde que adote")).toBe("Secretaria Municipal de Saúde"));
  it("controladoria", () => expect(extrairResponsavel("à Controladoria-Geral do Município que publique")).toBe("Controladoria-Geral do Município"));
  it("ausente", () => expect(extrairResponsavel("determinar que adote")).toBeUndefined());
});

describe("extrairItensDeDeliberacao", () => {
  const ms = demo.deliberacoes[0]!;
  const itens = extrairItensDeDeliberacao(ms.texto, ms.base);
  it("expande subitens e ignora itens sem verbo", () => {
    expect(itens.map((i) => i.item)).toEqual(["9.1.1", "9.1.2", "9.2", "9.3"]);
  });
  it("subitens herdam prazo e responsável", () => {
    expect(itens[0]!.prazoDias).toBe(60);
    expect(itens[0]!.responsavel).toBe("Secretaria Municipal de Administração");
    expect(itens[0]!.tipo).toBe("determinacao");
  });
  it("recomendação e ciência", () => {
    expect(itens[2]!.tipo).toBe("recomendacao");
    expect(itens[3]!.tipo).toBe("ciencia");
    expect(itens[3]!.prazoDias).toBeNull();
  });
  it("status e ids", () => {
    expect(itens.every((i) => i.status === "pendente" && i.evidencias.length === 0)).toBe(true);
    expect(new Set(itens.map((i) => i.id)).size).toBe(itens.length);
  });
  it("dias úteis e extenso 180", () => {
    const t = demo.deliberacoes[1]!;
    const r = extrairItensDeDeliberacao(t.texto, t.base);
    expect(r).toHaveLength(3);
    expect(r[0]).toMatchObject({ prazoDias: 15, prazoEmDiasUteis: true, responsavel: "Secretaria Municipal de Saúde" });
    expect(r[1]!.prazoDias).toBe(180);
    expect("prazoEmDiasUteis" in r[1]!).toBe(false);
    expect(r[2]!.tipo).toBe("ciencia");
  });
  it("marcadores romano e letra", () => {
    const t = demo.deliberacoes[2]!;
    const r = extrairItensDeDeliberacao(t.texto, t.base);
    expect(r.map((x) => x.item)).toEqual(["6.1", "I", "a)"]);
    expect(r[0]!.prazoDias).toBe(35);
    expect(r[1]!.tipo).toBe("recomendacao");
  });
  it("item simples numerado e linhas quebradas", () => {
    const r = extrairItensDeDeliberacao("1. Determinar à Prefeitura que, no prazo\nde 10 dias, regularize o cadastro.", base);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ prazoDias: 10, item: "1", responsavel: "Prefeitura" });
  });
  it("ciência ignora prazo no texto", () => {
    const r = extrairItensDeDeliberacao("1. Dar ciência ao Município, no prazo de 5 dias, de que...", base);
    expect(r[0]!.prazoDias).toBeNull();
  });
  it("sem itens", () => expect(extrairItensDeDeliberacao("Texto livre sem itens.", base)).toEqual([]));
  it("linha iniciada por número não vira item", () => {
    const r = extrairItensDeDeliberacao("1. Determinar que adote em\n30 dias úteis medidas.", base);
    expect(r).toHaveLength(1);
  });
});

describe("datas", () => {
  it("somarDias", () => expect(somarDias("2026-12-20", 15)).toBe("2027-01-04"));
  it("dias úteis pula fim de semana", () => expect(somarDiasUteis("2026-12-04", 1)).toBe("2026-12-07"));
  it("dias úteis pula feriado", () => expect(somarDiasUteis("2026-12-04", 1, ["2026-12-07"])).toBe("2026-12-08"));
  it("data inválida", () => expect(() => somarDias("2026-02-30", 1)).toThrow());
});

describe("calcularSituacao", () => {
  const s = (dias: number | null, hoje: string, p: Partial<Determinacao> = {}) =>
    calcularSituacao(mk({ dataCiencia: "2026-12-01", prazoDias: dias, ...p }), hoje);
  it("vencida", () => expect(s(10, "2026-12-12")).toEqual({ vencimento: "2026-12-11", diasRestantes: -1, faixa: "vencida" }));
  it("vence hoje é crítica", () => expect(s(10, "2026-12-11").faixa).toBe("critica"));
  it("limite 7", () => expect(s(10, "2026-12-04").faixa).toBe("critica"));
  it("8 dias atenção", () => expect(s(10, "2026-12-03").faixa).toBe("atencao"));
  it("limite 30", () => expect(s(40, "2026-12-11").faixa).toBe("atencao"));
  it("31 dias ok", () => expect(s(40, "2026-12-10").faixa).toBe("ok"));
  it("sem prazo", () => expect(s(null, "2026-12-02")).toEqual({ vencimento: null, diasRestantes: null, faixa: "sem_prazo" }));
  it("concluída", () => expect(s(10, "2027-01-01", { status: "cumprida" }).faixa).toBe("concluida"));
  it("não aplicável", () => expect(s(10, "2027-01-01", { status: "nao_aplicavel" }).faixa).toBe("concluida"));
  it("dias úteis com feriado", () => {
    const d = mk({ dataCiencia: "2026-12-04", prazoDias: 2, prazoEmDiasUteis: true });
    expect(calcularSituacao(d, "2026-12-04").vencimento).toBe("2026-12-08");
    expect(calcularSituacao(d, "2026-12-04", ["2026-12-07"]).vencimento).toBe("2026-12-09");
  });
});

describe("painel", () => {
  const p = painel(demo.cadastradas, demo.hoje);
  it("soma das faixas", () => expect(Object.values(p.porFaixa).reduce((a, b) => a + b, 0)).toBe(8));
  it("faixas esperadas", () => {
    expect(p.porFaixa.vencida).toBe(1);
    expect(p.porFaixa.concluida).toBe(2);
    expect(p.porFaixa.sem_prazo).toBe(1);
  });
  it("percentual cumprido ignora não aplicáveis", () => expect(p.percentualCumprido).toBe(14.3));
  it("por tribunal", () => {
    expect(p.porTribunal["TCE-MS"]).toEqual({ total: 3, abertas: 3, vencidas: 1 });
  });
  it("por responsável com não informado", () => expect(p.porResponsavel["Não informado"]?.total).toBe(3));
  it("próximos ordenados e sem concluídos", () => {
    const v = p.proximos.map((x) => x.vencimento);
    expect(v).toEqual([...v].sort());
    expect(p.proximos.find((x) => x.id === "demo-5")).toBeUndefined();
    expect(p.proximos[0]!.id).toBe("demo-1");
  });
  it("limita a 10", () => {
    const muitos = Array.from({ length: 15 }, (_, i) => mk({ id: `m${i}`, prazoDias: 10 + i }));
    expect(painel(muitos, "2026-12-02").proximos).toHaveLength(10);
  });
  it("lista vazia", () => expect(painel([], "2026-12-02").percentualCumprido).toBe(0));
});

describe("planoDeAcao", () => {
  const pl = planoDeAcao(demo.cadastradas, demo.hoje);
  it("só abertas, vencidas primeiro, sem prazo por último", () => {
    expect(pl).toHaveLength(6);
    expect(pl[0]!.faixa).toBe("vencida");
    expect(pl[pl.length - 1]!.ateQuando).toBe("Sem prazo fixado");
    expect(pl.map((l) => l.ordem)).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it("evidência por tipo e revisão humana", () => {
    expect(pl.every((l) => l.observacao.includes("revisão humana"))).toBe(true);
    expect(pl.find((l) => l.tipo === "recomendacao")!.evidenciaExigida).toMatch(/Justificativa/);
  });
});

describe("exportarCsv", () => {
  it("cabeçalho e linhas", () => {
    const linhas = exportarCsv(demo.cadastradas, demo.hoje).split("\r\n");
    expect(linhas).toHaveLength(9);
    expect(linhas[0]!.startsWith("id;tribunal")).toBe(true);
  });
  it("escapa aspas, ponto e vírgula e fórmulas", () => {
    const csv = exportarCsv([mk({ texto: '=SOMA(1;2) "x"' })], "2026-12-02");
    expect(csv).toContain(`"'=SOMA(1;2) ""x"""`);
  });
});

describe("demo", () => {
  it("3 deliberações e 8 cadastradas", () => {
    expect(demo.deliberacoes).toHaveLength(3);
    expect(demo.cadastradas).toHaveLength(8);
    expect(demo.extraidas.length).toBeGreaterThanOrEqual(9);
  });
});
