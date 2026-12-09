import { describe, expect, it } from "vitest";
import fixture from "./__fixtures__/itens-pca-pncp.json";
import { converterItensPcaPncp, fatoresRiscoPcaPncp } from "./pca-pncp";
import { calcularRisco } from "./risco";

describe("converterItensPcaPncp", () => {
  it("converte a lista publicada por uma unidade preservando o valor total e os zeros", () => {
    expect(converterItensPcaPncp(fixture)).toEqual([
      {
        objeto: "Equipamentos para atendimento ao público",
        quantidade: "2.1250",
        valorEstimado: "125000.01",
        unidadeResponsavel: "Central de Atendimento",
        prazo: "2026-12-20",
        categoria: "Material",
      },
      {
        objeto: "Serviço de manutenção preventiva",
        quantidade: "0.0000",
        valorEstimado: "0.00",
        unidadeResponsavel: null,
        prazo: null,
        categoria: "Serviço",
      },
    ]);
  });

  it("aceita lista vazia e distingue ausência de valor de valor zero", () => {
    expect(converterItensPcaPncp([])).toEqual([]);
    expect(converterItensPcaPncp([{ descricao: "Item" }])[0]).toEqual({
      objeto: "Item", quantidade: null, valorEstimado: null, unidadeResponsavel: null, prazo: null, categoria: null,
    });
  });

  it.each([
    { descricao: " " },
    { valorTotal: -1 },
    { valorTotal: 10_000_000_000_000 },
    { quantidade: 100_000_000_000 },
    { dataDesejada: "2026-02-29" },
  ])("rejeita a lista inteira se algum item tem campo inválido (%j)", (invalido) => {
    expect(() => converterItensPcaPncp([...fixture, { ...fixture[0], ...invalido }])).toThrow();
  });

  it("rejeita envelope de outro endpoint", () => {
    expect(() => converterItensPcaPncp({ data: fixture })).toThrow();
  });
});

describe("fatoresRiscoPcaPncp", () => {
  it("deriva a criticidade do valor e a folga dos dias corridos até a data desejada", () => {
    const [item] = converterItensPcaPncp(fixture);
    expect(fatoresRiscoPcaPncp(item!, "2026-11-20")).toEqual({
      criticidade: 3, dependencia: 3, historico: 3, folga: 3,
    });
    const fatoresVencidos = fatoresRiscoPcaPncp(item!, "2026-12-21");
    expect(fatoresVencidos.folga).toBe(1);
    expect(calcularRisco(fatoresVencidos).classe).toBe("alto");
  });

  it("adota a maior criticidade e a menor folga quando faltam valor e data", () => {
    const [item] = converterItensPcaPncp([{ descricao: "Item sem estimativa" }]);
    expect(fatoresRiscoPcaPncp(item!, "2026-12-01")).toEqual({
      criticidade: 5, dependencia: 3, historico: 3, folga: 1,
    });
  });
});
