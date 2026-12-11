import { describe, expect, it } from "vitest";
import { calcularAta, calcularItem, calcularRegistroAta, emReais, marcosVigencia, valorItemCentavos, vigencia, situacaoEfetiva } from "./index";

const dados = { dataAssinatura: "2026-07-01", vigenciaFim: "2027-01-31", prorrogadaAte: "2027-04-10" };

describe("vigência da ata", () => {
  it("usa a prorrogação registrada e inclui tanto o 90º dia quanto o último dia", () => {
    expect(vigencia(dados, "2027-01-09")).toEqual({ fim: "2027-04-10", diasRestantes: 91, situacao: "vigente" });
    expect(vigencia(dados, "2027-01-10").situacao).toBe("a_vencer");
    expect(vigencia(dados, "2027-04-10").situacao).toBe("a_vencer");
    expect(vigencia(dados, "2027-04-11").situacao).toBe("vencida");
    expect(vigencia({ ...dados, prorrogadaAte: null }, "2027-02-01").situacao).toBe("vencida");
  });
  it("agenda os três marcos e mantém apenas o aplicável quando o prazo é curto", () => {
    expect(marcosVigencia(dados)).toEqual([
      { dias: 90, data: "2027-01-10" }, { dias: 60, data: "2027-02-09" }, { dias: 30, data: "2027-03-11" },
    ]);
    expect(marcosVigencia({ ...dados, dataAssinatura: "2027-04-01" })).toEqual([{ dias: 30, data: "2027-04-01" }]);
  });
});

describe("consumo da ata", () => {
  const base = { unidade: "kg", quantidadeRegistrada: "2.5000", valorUnitarioCentavos: "101" };
  it("arredonda em centavos e preserva saldo em valor como diferença", () => {
    expect(calcularItem({ ...base, quantidadeConsumida: "2.0000" })).toMatchObject({
      quantidadeSaldo: "0.5000", valorRegistradoCentavos: "253", valorConsumidoCentavos: "202", valorSaldoCentavos: "51",
      consumoPercentual: 80, situacaoSaldo: "normal",
    });
    expect(calcularItem({ ...base, quantidadeConsumida: "2.0001" }).situacaoSaldo).toBe("acima_de_80");
    expect(calcularItem({ ...base, quantidadeConsumida: "2.5000" }).situacaoSaldo).toBe("esgotado");
    expect(emReais(valorItemCentavos("3.1225", "90877665544332").toString())).toBe("2837655106621.77");
  });
  it("agrupa as quantidades por unidade e pondera o percentual pelo preço", () => {
    const r = calcularAta([
      { ...base, quantidadeConsumida: "0", quantidadeRegistrada: "2", valorUnitarioCentavos: "500" },
      { ...base, unidade: "un", quantidadeConsumida: "45", quantidadeRegistrada: "100", valorUnitarioCentavos: "90" },
      { ...base, quantidadeConsumida: "0.5", quantidadeRegistrada: "1", valorUnitarioCentavos: "0" },
    ]);
    expect(r).toMatchObject({
      valorRegistradoCentavos: "10000", valorConsumidoCentavos: "4050", valorSaldoCentavos: "5950",
      consumoPercentual: 40.5, situacaoSaldo: "normal",
      quantidades: [{ unidade: "kg", registrada: "3.0000", consumida: "0.5000", saldo: "2.5000" },
        { unidade: "un", registrada: "100.0000", consumida: "45.0000", saldo: "55.0000" }],
    });
  });
  it("inclui a vigência efetiva em cada item", () => {
    const r = calcularRegistroAta(dados, [{ ...base, quantidadeConsumida: "1" }], "2027-03-01");
    expect(r.itens[0]?.vigencia).toEqual(r.vigencia);
    expect(r.vigencia).toMatchObject({ fim: "2027-04-10", situacao: "a_vencer" });
  });
  it("trata atas sem itens e itens sem preço", () => {
    expect(calcularAta([])).toMatchObject({ consumoPercentual: 0, situacaoSaldo: "normal" });
    expect(calcularAta([{ ...base, valorUnitarioCentavos: "0", quantidadeConsumida: "2.5" }])).toMatchObject({
      consumoPercentual: 100, situacaoSaldo: "esgotado", valorRegistradoCentavos: "0",
    });
  });
});

it("consolida a maior prorrogação registrada e mantém o cancelamento efetivo", () => {
  const ata = { prorrogadaAte: "2027-06-01", situacao: "ativa" as const };
  expect(situacaoEfetiva(ata, [])).toEqual(ata);
  expect(situacaoEfetiva(ata, [
    { tipo: "prorrogacao", prorrogadaAte: "2027-07-01" },
    { tipo: "cancelamento", prorrogadaAte: null },
    { tipo: "prorrogacao", prorrogadaAte: "2027-06-15" },
  ])).toEqual({ prorrogadaAte: "2027-07-01", situacao: "cancelada" });
});
