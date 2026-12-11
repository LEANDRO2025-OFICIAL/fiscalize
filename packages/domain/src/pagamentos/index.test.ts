import { describe, expect, it } from "vitest";
import { montarFila, type Exigibilidade } from ".";

const agora = new Date("2027-05-10T12:00Z");
const registro = (id: string, data: string, campos: Partial<Exigibilidade> = {}): Exigibilidade => ({
  id, categoria: "bens", fonteRecurso: "Recursos próprios", exigivelEm: new Date(data), pagoEm: null, ...campos,
});

describe("ordem cronológica de pagamentos", () => {
  it("ordena por exigibilidade, desempata por ID e só posiciona os pendentes", () => {
    const registros = [
      registro("c", "2027-04-03"), registro("b", "2027-04-03"), registro("a", "2027-04-01", { pagoEm: new Date("2027-04-02") }),
    ];
    const [grupo] = montarFila(registros, agora);
    expect(grupo?.itens.map((i) => [i.id, i.posicao, i.emAlerta])).toEqual([
      ["a", null, false], ["b", 1, true], ["c", 2, true],
    ]);
    expect(registros.map((r) => r.id)).toEqual(["c", "b", "a"]);
  });

  it("começa a posição em cada combinação de fonte e categoria e sinaliza apenas após 30 dias", () => {
    const limite = "2027-04-10T12:00Z";
    const fila = montarFila([
      registro("a", limite),
      registro("b", "2027-04-10T11:59:59.999Z"),
      registro("c", limite, { categoria: "locacao" }),
      registro("d", limite, { fonteRecurso: null }),
      registro("e", limite, { fonteRecurso: "Convênio" }),
      registro("f", limite, { categoria: "servico" }),
      registro("g", limite, { categoria: "obra" }),
    ], agora);
    expect(fila).toHaveLength(6);
    expect(fila.every(({ itens }) => itens[0]?.posicao === 1)).toBe(true);
    expect(fila.flatMap(({ itens }) => itens).filter((i) => i.emAlerta).map((i) => i.id)).toEqual(["b"]);
    expect(montarFila([], agora)).toEqual([]);
  });
});
