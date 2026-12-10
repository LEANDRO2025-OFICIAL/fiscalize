import { describe, expect, it } from "vitest";
import { fatorGlobal, fatorIndicador, glosaImrCentavos, sugestaoImr, validarFaixas } from "./index";

const faixas = [{ ate_percentual_atendido: 70, fator: 0.5 }, { ate_percentual_atendido: 90, fator: 0.9 }, { ate_percentual_atendido: 100, fator: 1 }];

describe("validarFaixas", () => {
  it("aceita faixas crescentes terminando em 100", () => expect(validarFaixas(faixas)).toEqual({ ok: true, faixas }));
  it("recusa vazio, não lista e itens malformados", () => {
    for (const x of [[], null, "x", [null], [{ ate_percentual_atendido: "90", fator: 1 }], [{ ate_percentual_atendido: 100 }]]) expect(validarFaixas(x).ok).toBe(false);
  });
  it("recusa limite fora de 0..100, fator fora de 0..1, NaN", () => {
    expect(validarFaixas([{ ate_percentual_atendido: 101, fator: 1 }]).ok).toBe(false);
    expect(validarFaixas([{ ate_percentual_atendido: -1, fator: 1 }, { ate_percentual_atendido: 100, fator: 1 }]).ok).toBe(false);
    expect(validarFaixas([{ ate_percentual_atendido: 100, fator: 1.01 }]).ok).toBe(false);
    expect(validarFaixas([{ ate_percentual_atendido: 100, fator: -0.1 }]).ok).toBe(false);
    expect(validarFaixas([{ ate_percentual_atendido: 100, fator: NaN }]).ok).toBe(false);
  });
  it("recusa limites repetidos ou fora de ordem e última faixa diferente de 100", () => {
    expect(validarFaixas([{ ate_percentual_atendido: 50, fator: 0 }, { ate_percentual_atendido: 50, fator: 1 }, { ate_percentual_atendido: 100, fator: 1 }]).ok).toBe(false);
    expect(validarFaixas([{ ate_percentual_atendido: 90, fator: 1 }, { ate_percentual_atendido: 50, fator: 0 }, { ate_percentual_atendido: 100, fator: 1 }]).ok).toBe(false);
    expect(validarFaixas([{ ate_percentual_atendido: 90, fator: 1 }]).ok).toBe(false);
  });
  it("aceita faixa única 0 a 100 e fatores extremos 0 e 1", () => expect(validarFaixas([{ ate_percentual_atendido: 100, fator: 0 }]).ok).toBe(true));
});

describe("fatorIndicador", () => {
  it("limite pertence à faixa que termina nele", () => {
    expect(fatorIndicador(faixas, 0)).toBe(0.5);
    expect(fatorIndicador(faixas, 70)).toBe(0.5);
    expect(fatorIndicador(faixas, 70.01)).toBe(0.9);
    expect(fatorIndicador(faixas, 90)).toBe(0.9);
    expect(fatorIndicador(faixas, 90.01)).toBe(1);
    expect(fatorIndicador(faixas, 100)).toBe(1);
  });
  it("recusa percentual inválido e faixas inválidas", () => {
    expect(() => fatorIndicador(faixas, -0.01)).toThrow();
    expect(() => fatorIndicador(faixas, 100.01)).toThrow();
    expect(() => fatorIndicador(faixas, NaN)).toThrow();
    expect(() => fatorIndicador([], 50)).toThrow();
  });
});

describe("fatorGlobal", () => {
  it("pondera pelo peso", () => expect(fatorGlobal([{ peso: 3, fator: 1 }, { peso: 1, fator: 0.5 }])).toBe(0.875));
  it("sem indicadores, fator 1", () => expect(fatorGlobal([])).toBe(1));
  it("arredonda a 4 casas, meio para cima", () => {
    expect(fatorGlobal([{ peso: 1, fator: 1 }, { peso: 2, fator: 0 }])).toBe(0.3333);
    expect(fatorGlobal([{ peso: 1, fator: 1 }, { peso: 1, fator: 0.0001 }])).toBe(0.5001);
  });
  it("recusa peso não positivo e fator fora de 0..1", () => {
    expect(() => fatorGlobal([{ peso: 0, fator: 1 }])).toThrow();
    expect(() => fatorGlobal([{ peso: -1, fator: 1 }])).toThrow();
    expect(() => fatorGlobal([{ peso: 1, fator: 1.1 }])).toThrow();
  });
});

describe("glosaImrCentavos", () => {
  it("fator 1 sem glosa, fator 0 glosa total", () => {
    expect(glosaImrCentavos(123_456, 1)).toBe(0);
    expect(glosaImrCentavos(123_456, 0)).toBe(123_456);
    expect(glosaImrCentavos(0, 0.5)).toBe(0);
  });
  it("arredonda ao centavo, meio para cima", () => {
    expect(glosaImrCentavos(10_000, 0.875)).toBe(1_250);
    expect(glosaImrCentavos(1, 0.5)).toBe(1); // 0,5 centavo sobe
    expect(glosaImrCentavos(3, 0.8333)).toBe(1); // 0,5001 centavo
    expect(glosaImrCentavos(3, 0.8334)).toBe(0); // 0,4998 centavo
    expect(glosaImrCentavos(1_000_001, 0.9)).toBe(100_000); // 100000,1
  });
  it("recusa valor não inteiro, negativo e fator inválido", () => {
    expect(() => glosaImrCentavos(10.5, 1)).toThrow();
    expect(() => glosaImrCentavos(-1, 1)).toThrow();
    expect(() => glosaImrCentavos(100, 1.0001)).toThrow();
    expect(() => glosaImrCentavos(100, -0.1)).toThrow();
  });
});

describe("sugestaoImr", () => {
  it("combina faixas, pesos e valor medido", () => {
    const s = sugestaoImr([{ peso: 2, faixas, percentualAtendido: 95 }, { peso: 2, faixas, percentualAtendido: 60 }], 1_000_000);
    expect(s).toEqual({ fator: 0.75, glosaCentavos: 250_000 });
  });
});
