import { describe, expect, it } from "vitest";
import { CSV_MODELO, classeAbcPorDescricao, curvaAbc, lerNumero, lerPlanilhaCsv, participacaoPorClasse } from "./index";

describe("lerNumero", () => {
  it("aceita formato brasileiro e internacional", () => {
    expect(lerNumero("1.234,56")).toBe(1234.56);
    expect(lerNumero("R$ 1.234,56")).toBe(1234.56);
    expect(lerNumero("1234.56")).toBe(1234.56);
    expect(lerNumero("1,234.56")).toBe(1234.56);
    expect(lerNumero("12.5")).toBe(12.5);
    expect(lerNumero("1.234")).toBe(1234);
    expect(lerNumero("58,4")).toBe(58.4);
  });
  it("recusa lixo", () => {
    for (const s of ["", "abc", "1,2,3", "1..2", "12a"]) expect(lerNumero(s)).toBeNaN();
  });
});

describe("lerPlanilhaCsv", () => {
  it("lê o modelo com ponto e vírgula e acentos no cabeçalho", () => {
    const r = lerPlanilhaCsv(CSV_MODELO);
    expect(r.erros).toEqual([]);
    expect(r.itens).toHaveLength(3);
    expect(r.itens[1]).toEqual({ codigo: "EX-002", descricao: "Concreto estrutural fck 25 MPa (exemplo)", unidade: "m³", quantidade: 45.5, valorUnitario: 812.9 });
  });
  it("aceita cabeçalho variado, vírgula como separador e aspas", () => {
    const r = lerPlanilhaCsv('Descricao,UND,Qtde,Valor Unitario\n"Pintura, duas demãos",m2,10,"1,234.50"\n');
    expect(r.erros).toEqual([]);
    expect(r.itens[0]).toEqual({ descricao: "Pintura, duas demãos", unidade: "m2", quantidade: 10, valorUnitario: 1234.5 });
  });
  it("aceita TAB", () => {
    expect(lerPlanilhaCsv("descrição\tunidade\tquantidade\tpreço unitário\nItem\tun\t2\t3,5").itens[0]?.valorUnitario).toBe(3.5);
  });
  it("aproveita as linhas boas e aponta o erro por linha", () => {
    const r = lerPlanilhaCsv("descrição;unidade;quantidade;preço unitário\nA;un;1;10\n;un;1;10\nC;un;-2;10\nD;un;1;abc\nE;un;3;0");
    expect(r.itens.map((i) => i.descricao)).toEqual(["A", "E"]);
    expect(r.erros.map((e) => [e.linha, e.campo])).toEqual([[3, "descrição"], [4, "quantidade"], [5, "preço unitário"]]);
  });
  it("planilha vazia e cabeçalho incompleto viram erro, sem exceção", () => {
    expect(lerPlanilhaCsv("  \n").erros[0]?.mensagem).toBe("Planilha vazia.");
    expect(lerPlanilhaCsv("descrição;quantidade\nA;1").erros[0]?.mensagem).toMatch(/unidade, preço unitário/);
  });
  it("corta no limite de itens do contrato", () => {
    const corpo = Array.from({ length: 105 }, (_, i) => `Item ${i};un;1;1`).join("\n");
    const r = lerPlanilhaCsv(`descrição;unidade;quantidade;preço unitário\n${corpo}`);
    expect(r.itens).toHaveLength(100);
    expect(r.erros[0]?.campo).toBe("arquivo");
  });
});

describe("curvaAbc", () => {
  it("classifica pelo acumulado antes do item", () => {
    const c = curvaAbc([
      { descricao: "c", quantidade: 1, valorUnitario: 10 },
      { descricao: "a", quantidade: 1, valorUnitario: 70 },
      { descricao: "b", quantidade: 1, valorUnitario: 15 },
      { descricao: "d", quantidade: 1, valorUnitario: 5 },
    ]);
    expect(c.total).toBe(100);
    expect(c.linhas.map((l) => [l.descricao, l.classe])).toEqual([["a", "A"], ["b", "A"], ["c", "B"], ["d", "C"]]);
    expect(c.linhas[1]?.acumulado).toBeCloseTo(85);
    expect(c.contagem).toEqual({ A: 2, B: 1, C: 1 });
    expect(c.valorPorClasse).toEqual({ A: 85, B: 10, C: 5 });
  });
  it("lista vazia ou total zero não quebra", () => {
    expect(curvaAbc([]).total).toBe(0);
    expect(curvaAbc([{ descricao: "x", quantidade: 1, valorUnitario: 0 }]).linhas[0]?.classe).toBe("A");
  });
});

describe("participacaoPorClasse", () => {
  const curva = curvaAbc([
    { descricao: "Escavação", quantidade: 5, valorUnitario: 2 },
    { descricao: "Concreto", quantidade: 10, valorUnitario: 8.5 },
    { descricao: "Pintura", quantidade: 1, valorUnitario: 5 },
  ]);

  it("usa as classes do contrato e os subtotais da medição, mesmo em outra ordem", () => {
    const participacao = participacaoPorClasse([
      { descricao: "Pintura", subtotal: 5 },
      { descricao: "Escavação", subtotal: 6 },
      { descricao: "Concreto", subtotal: 17 },
    ], curva);
    expect(participacao?.A).toBeCloseTo(60.7143);
    expect(participacao?.B).toBeCloseTo(21.4286);
    expect(participacao?.C).toBeCloseTo(17.8571);
  });

  it("retorna zero para a classe A quando só outras classes foram medidas", () => {
    expect(participacaoPorClasse([{ descricao: "Pintura", subtotal: 5 }], curva)).toEqual({ A: 0, B: 0, C: 100 });
  });

  it("requer que todas as linhas tenham correspondência, inclusive as de subtotal zero", () => {
    expect(participacaoPorClasse([
      { descricao: "Concreto", subtotal: 17 },
      { descricao: "Descrição sem correspondência", subtotal: 0 },
    ], curva)).toBeNull();
    expect(classeAbcPorDescricao(curva, "Concreto")).toBe("A");
  });

  it("não associa uma descrição que identifica mais de um item do contrato", () => {
    const curvaAmbigua = curvaAbc([
      { descricao: "Pintura", quantidade: 10, valorUnitario: 1 },
      { descricao: "Pintura", quantidade: 1, valorUnitario: 1 },
    ]);
    expect(classeAbcPorDescricao(curvaAmbigua, "Pintura")).toBeUndefined();
    expect(participacaoPorClasse([{ descricao: "Pintura", subtotal: 1 }], curvaAmbigua)).toBeNull();
  });

  it("omite percentuais quando não há valor medido ou o subtotal é inválido", () => {
    expect(participacaoPorClasse([], curva)).toBeNull();
    for (const subtotal of [0, -1, NaN, Infinity]) {
      expect(participacaoPorClasse([{ descricao: "Concreto", subtotal }], curva)).toBeNull();
    }
  });
});
