import { describe, expect, it } from "vitest";
import { calcularLimiteAlteracoes as calc, reformaEfetiva, textoAlertaExcedido, ultimaAlteracaoVigencia } from "./index";

const base = 1_000_000;
describe("calcularLimiteAlteracoes", () => {
  it("25,00% exato não excede", () => {
    const r = calc({ valorInicial: base, aditivos: [{ tipo: "acrescimo", valor: 250_000 }], reforma: false });
    expect(r.percAcrescimo).toBe(25);
    expect(r.situacaoAcrescimo).toBe("atencao");
    expect(r.saldoAcrescimo).toBe(0);
  });
  it("1 centavo acima excede", () => {
    const r = calc({ valorInicial: base, aditivos: [{ tipo: "acrescimo", valor: "250000.01" }], reforma: false });
    expect(r.situacaoAcrescimo).toBe("excedido");
    expect(r.saldoAcrescimo).toBe(-0.01);
  });
  it("80% do limite (20%) é atenção; abaixo é ok", () => {
    expect(calc({ valorInicial: base, aditivos: [{ tipo: "acrescimo", valor: 200_000 }], reforma: false }).situacaoAcrescimo).toBe("atencao");
    expect(calc({ valorInicial: base, aditivos: [{ tipo: "acrescimo", valor: 199_999.99 }], reforma: false }).situacaoAcrescimo).toBe("ok");
  });
  it("reforma eleva só o acréscimo a 50%", () => {
    const r = calc({ valorInicial: base, aditivos: [{ tipo: "acrescimo", valor: 400_000 }, { tipo: "reducao", valor: 300_000 }], reforma: true });
    expect(r.limiteAcrescimo).toBe(50);
    expect(r.situacaoAcrescimo).toBe("atencao");
    expect(r.limiteSupressao).toBe(25);
    expect(r.situacaoSupressao).toBe("excedido");
  });
  it("sem reforma, 30% de acréscimo excede", () => {
    expect(calc({ valorInicial: base, aditivos: [{ tipo: "acrescimo", valor: 300_000 }], reforma: false }).situacaoAcrescimo).toBe("excedido");
  });
  it("não compensa acréscimo com supressão", () => {
    const r = calc({ valorInicial: base, aditivos: [{ tipo: "acrescimo", valor: 300_000 }, { tipo: "reducao", valor: 300_000 }], reforma: false });
    expect(r.acrescimos).toBe(300_000);
    expect(r.supressoes).toBe(300_000);
    expect(r.situacaoAcrescimo).toBe("excedido");
    expect(r.situacaoSupressao).toBe("excedido");
  });
  it("aditivo de prazo e outros tipos não contam", () => {
    const r = calc({ valorInicial: base, aditivos: [{ tipo: "prorrogacao", valor: 900_000 }, { tipo: "acerto", valor: 5 }], reforma: false });
    expect(r.acrescimos).toBe(0);
    expect(r.supressoes).toBe(0);
    expect(r.situacaoAcrescimo).toBe("ok");
  });
  it("soma em centavos sem erro de ponto flutuante", () => {
    const r = calc({ valorInicial: 100, aditivos: [{ tipo: "acrescimo", valor: 0.1 }, { tipo: "acrescimo", valor: 0.2 }], reforma: false });
    expect(r.acrescimos).toBe(0.3);
  });
  it("valor inicial zero não quebra", () => {
    const r = calc({ valorInicial: 0, aditivos: [{ tipo: "acrescimo", valor: 10 }], reforma: false });
    expect(r.percAcrescimo).toBe(0);
    expect(r.situacaoAcrescimo).toBe("ok");
  });
});
describe("textoAlertaExcedido", () => {
  it("só devolve texto quando excedido", () => {
    expect(textoAlertaExcedido(calc({ valorInicial: base, aditivos: [], reforma: false }))).toBeNull();
    expect(textoAlertaExcedido(calc({ valorInicial: base, aditivos: [{ tipo: "acrescimo", valor: 300_000 }], reforma: false }))).toContain("art. 125 da Lei 14.133/2021");
  });
});

describe("reformaEfetiva", () => {
  it("vale o cadastro do contrato; a simulação só liga", () => {
    expect(reformaEfetiva(true, false)).toBe(true);
    expect(reformaEfetiva(false, true)).toBe(true);
    expect(reformaEfetiva(false, false)).toBe(false);
    expect(reformaEfetiva(null)).toBe(false);
  });
  it("contrato de reforma tem teto de 50% de acréscimo", () => {
    const aditivos = [{ tipo: "acrescimo", valor: 400_000 }];
    expect(calc({ valorInicial: base, aditivos, reforma: false }).situacaoAcrescimo).toBe("excedido");
    expect(calc({ valorInicial: base, aditivos, reforma: reformaEfetiva(true) }).situacaoAcrescimo).not.toBe("excedido");
  });
});

it("usa o último termo assinado na data de referência e preserva aditivos publicados do histórico", () => {
  const publicado = { numero: 1, vigenciaFim: "2027-09-01", dataPublicacao: "2026-04-01" };
  const formalizado = { numero: 2, vigenciaFim: "2027-06-01", situacao: "formalizado", dataAssinatura: "2026-07-01" } as const;
  const proposto = { numero: 3, vigenciaFim: "2028-01-01", situacao: "proposto" } as const;
  const registros = [proposto, publicado, formalizado];
  expect(ultimaAlteracaoVigencia(registros, "2026-06-01")).toEqual(publicado);
  expect(ultimaAlteracaoVigencia(registros, "2026-07-01")).toEqual(formalizado);
});
