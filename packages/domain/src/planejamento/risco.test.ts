import { describe, expect, it } from "vitest";
import { calcularRisco, folgaParaEscala, valorParaCriticidade } from "./risco";

const fatores = { criticidade: 3, dependencia: 5, historico: 1, folga: 1 };

describe("calcularRisco", () => {
  it.each([
    [1, 3, "alto"],
    [1.001, 3, "alto"],
    [1.004, 2.99, "medio"],
    [2, 1.5, "medio"],
    [2.01, 1.49, "baixo"],
    [5, 0.6, "baixo"],
  ])("classifica com folga %s pelo score arredondado", (folga, score, classe) => {
    const entrada = { ...fatores, folga };
    expect(calcularRisco(entrada)).toEqual({ score, classe, fatores: entrada });
  });

  it.each(Object.keys(fatores))("valida o fator %s", (nome) => {
    for (const valor of [0.99, 5.01, NaN, Infinity, -Infinity, "3", undefined]) {
      expect(() => calcularRisco({ ...fatores, [nome]: valor })).toThrow(`Fator ${nome} deve estar entre 1 e 5`);
    }
  });

  it.each([1, 5])("aceita o limite %s em todos os fatores", (limite) => {
    expect(calcularRisco({ criticidade: limite, dependencia: limite, historico: limite, folga: limite }).score)
      .toBe(limite ** 2 / 5);
  });
});

describe("folgaParaEscala", () => {
  it.each([[0, 1], [14, 1], [15, 2], [29, 2], [30, 3], [59, 3], [60, 4], [89, 4], [90, 5], [120, 5]])(
    "converte %s dias em %s", (dias, escala) => expect(folgaParaEscala(dias)).toBe(escala),
  );
  it("rejeita dias negativos", () => expect(() => folgaParaEscala(-1)).toThrow());
});

describe("valorParaCriticidade", () => {
  it.each([
    [0, 1], [49_999.99, 1], [50_000, 2], [99_999.99, 2], [100_000, 3],
    [499_999.99, 3], [500_000, 4], [999_999.99, 4], [1_000_000, 5], [2_000_000, 5],
  ])("converte o valor %s em %s", (valor, criticidade) => expect(valorParaCriticidade(valor)).toBe(criticidade));
  it("rejeita valores negativos", () => expect(() => valorParaCriticidade(-0.01)).toThrow());
});
