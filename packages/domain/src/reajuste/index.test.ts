import { strFromU8, unzipSync } from "fflate";
import { documentoParaDocx } from "../planejamento/docx";
import { describe, expect, it } from "vitest";
import { anualidadeCompletada, calcularReajuste, INDICES_REAJUSTE } from ".";
import { gerarMinutaApostila } from "./apostila";

const contrato = {
  dataBase: "2024-02-29", referencia: "2025-02-28", indice: "IPCA",
  indiceInicial: "100,00000000", indiceFinal: "106.125",
  valorGlobalCentavos: 100_000, saldoCentavos: 50_000,
};

describe("reajuste por índice", () => {
  it("conta a anualidade da data-base, inclusive em anos não bissextos", () => {
    expect(anualidadeCompletada(contrato.dataBase, "2025-02-27")).toBeNull();
    expect(anualidadeCompletada(contrato.dataBase, "2025-02-28")).toBe("2025-02-28");
    expect(anualidadeCompletada(contrato.dataBase, "2028-02-28")).toBe("2027-02-28");
    expect(anualidadeCompletada(contrato.dataBase, "2028-02-29")).toBe("2028-02-29");
    expect(anualidadeCompletada("2025-02-29", "2027-01-01")).toBeNull();
    expect(calcularReajuste({ ...contrato, referencia: "2025-02-27" }).ok).toBe(false);
  });

  it.each(INDICES_REAJUSTE)("aplica %s ao saldo e preserva a parcela executada", (indice) => {
    expect(calcularReajuste({ ...contrato, indice })).toEqual({ ok: true, calculo: {
      indice, dataBase: contrato.dataBase, anualidade: "2025-02-28", indiceInicial: "100.00000000", indiceFinal: "106.12500000", percentual: "6.12500000",
      saldoAnteriorCentavos: 50_000, saldoNovoCentavos: 53_063,
      valorAnteriorCentavos: 100_000, valorNovoCentavos: 103_063,
    } });
  });

  it("aceita variação negativa e arredonda meio centavo no valor final", () => {
    expect(calcularReajuste({ ...contrato, indiceInicial: "2", indiceFinal: "1", saldoCentavos: 1 }))
      .toMatchObject({ ok: true, calculo: { percentual: "-50.00000000", saldoNovoCentavos: 1, valorNovoCentavos: 100_000 } });
    expect(calcularReajuste({ ...contrato, indiceFinal: "98" }))
      .toMatchObject({ ok: true, calculo: { percentual: "-2.00000000", saldoNovoCentavos: 49_000, valorNovoCentavos: 99_000 } });
  });

  it.each([0, -1, Infinity, "1e6", "1,000000001", "", true])("recusa número-índice inválido %s", (indiceFinal) => {
    expect(calcularReajuste({ ...contrato, indiceFinal }).ok).toBe(false);
  });

  it("recusa índice desconhecido e valores monetários fora dos limites", () => {
    for (const invalido of [
      { indice: "outro" }, { saldoCentavos: -1 }, { saldoCentavos: 100_001 },
      { valorGlobalCentavos: Number.MAX_SAFE_INTEGER + 1 },
      { indiceInicial: "0.00000001", indiceFinal: "999999999999" },
    ]) expect(calcularReajuste({ ...contrato, ...invalido }).ok).toBe(false);
  });

  it("gera a memória de cálculo da minuta com referência para preenchimento e sem assinatura", () => {
    const resultado = calcularReajuste(contrato);
    if (!resultado.ok) throw new Error(resultado.erro);
    const minuta = gerarMinutaApostila({ ...resultado.calculo, numeroContrato: "01/2025", objeto: "Serviços", contratada: "Fictícia" });
    expect(minuta.titulo).toBe("Minuta de termo de apostilamento");
    expect(minuta.assinaturas).toBeUndefined();
    const texto = minuta.secoes.map((s) => s.texto).join("\n");
    expect(texto).toContain("[PREENCHER referência legal a conferir]");
    expect(texto).toContain("R$ 530,63");
    expect(texto).toContain("R$ 1.030,63");
    const xml = strFromU8(unzipSync(documentoParaDocx(minuta))["word/document.xml"]!);
    expect(xml).toContain("MINUTA DE TERMO DE APOSTILAMENTO");
    expect(xml).toContain("[PREENCHER referência legal a conferir]");
    expect(xml).not.toMatch(/Assinaturas|Responsável: ____/);
  });
});
