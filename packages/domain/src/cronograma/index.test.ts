import { describe, expect, it } from "vitest";
import { compararCronograma, validarCronograma } from ".";

const previsao = (competencia: string, percentualFisicoPrevisto: string, valorPrevisto: string) =>
  ({ competencia, percentualFisicoPrevisto, valorPrevisto });
const medicao = (competencia: string, valorLiquido: string, situacao = "aprovada") =>
  ({ competencia, valorLiquido, situacao });

describe("validar cronograma", () => {
  it("aceita cronograma parcial, vazio e os limites exatos", () => {
    expect(validarCronograma([], "0.00")).toEqual({ ok: true, previsoes: [] });
    const primeira = previsao("2026-08", "66,66", "10.10");
    expect(validarCronograma([primeira], "30.30")).toMatchObject({ ok: true });
    expect(validarCronograma([primeira, previsao("2026-09", "33.34", "20.20")], "30.30"))
      .toMatchObject({ ok: true, previsoes: [{ percentualFisicoPrevisto: "66.66" }, { valorPrevisto: "20.20" }] });
    expect(validarCronograma([previsao("2026-09", "0", "9999999999999999.99")], "9999999999999999.99").ok).toBe(true);
  });

  it("recusa totais acima dos limites, mesmo que cada linha seja válida", () => {
    const primeira = previsao("2026-08", "66.67", "460");
    expect(validarCronograma([primeira, previsao("2026-09", "33.34", "900")], "2000"))
      .toMatchObject({ ok: false, erro: expect.stringContaining("100%") });
    expect(validarCronograma([primeira, previsao("2026-09", "33.33", "540.01")], "1000"))
      .toMatchObject({ ok: false, erro: expect.stringContaining("valor global") });
  });

  it.each(["2026-00", "2026-13", "2026-1", "0000-05", "2026-09\n"])("recusa a competência %j", (mes) => {
    expect(validarCronograma([previsao(mes, "10", "20")], "1000").ok).toBe(false);
  });

  it("recusa duplicatas, valores inválidos e documento malformado", () => {
    const p = previsao("2026-08", "1", "20");
    for (const dado of [null, {}, [null], [p, p], [{ ...p, valorPrevisto: -1 }],
      [{ ...p, percentualFisicoPrevisto: "0.001" }], [{ ...p, valorPrevisto: "NaN" }]]) {
      expect(validarCronograma(dado, "100").ok).toBe(false);
    }
  });
});

describe("comparar cronograma", () => {
  it("consolida os valores líquidos aprovados por mês, incluindo mês sem previsão", () => {
    const curva = compararCronograma([
      previsao("2026-10", "40", "500"),
      previsao("2026-08", "40", "400"),
    ], [
      medicao("2026-08-01", "150"),
      medicao("2026-08-30", "140"),
      medicao("2026-08-31", "100", "submetida"),
      medicao("2026-09-01", "160"),
    ], "1000");
    expect(curva).toMatchObject([
      { competencia: "2026-08", valorRealizado: 290, desvioFinanceiro: -110, desvioFisicoAcumulado: -11, atrasoSuperiorADezPontos: true, status: "atrasado" },
      { competencia: "2026-09", valorPrevisto: 0, valorRealizado: 160, valorRealizadoAcumulado: 450, desvioFisicoAcumulado: 5, status: "em_dia" },
      { competencia: "2026-10", valorRealizado: 0, valorPrevistoAcumulado: 900, desvioFinanceiroAcumulado: -450, fisicoPrevistoAcumulado: 80, fisicoRealizadoAcumulado: 45, status: "atrasado" },
    ]);
  });

  it.each([
    ["34.99", "atrasado", false], ["35", "em_dia", false], ["45", "em_dia", false], ["45.01", "adiantado", false],
    ["30", "atrasado", false], ["29.99", "atrasado", true],
  ])("classifica exatamente os limites para %s", (liquido, status, atrasoSuperiorADezPontos) => {
    expect(compararCronograma([previsao("2026-08", "40", "40")], [medicao("2026-08-01", liquido)], "100"))
      .toMatchObject([{ status, atrasoSuperiorADezPontos }]);
  });

  it("trata valor global zero e ausência de cronograma", () => {
    const m = [medicao("2026-08-01", "0")];
    expect(compararCronograma([], m, "0")).toEqual([]);
    expect(compararCronograma([previsao("2026-08", "0", "0")], m, "0"))
      .toMatchObject([{ fisicoRealizadoAcumulado: 0, desvioFisicoAcumulado: 0, status: "em_dia" }]);
  });
});
