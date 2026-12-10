import { describe, expect, it } from "vitest";
import { consolidarPorFornecedor as consolidar, faixaHHI, normalizarCnpj } from "./index";

const c = (id: string, cnpj: string, valor: number | string, nome = "F") => ({ id, fornecedorNome: nome, fornecedorCnpj: cnpj, valorGlobal: valor });

describe("fornecedores", () => {
  it("HHI de um fornecedor é 10000 e faixa alta", () => {
    const r = consolidar([c("1", "11111111000111", 100), c("2", "11.111.111/0001-11", 50)]);
    expect(r.fornecedores).toHaveLength(1);
    expect(r.indiceHHI).toBe(10000);
    expect(r.faixa).toBe("alta");
    expect(r.fornecedores[0]!.participacaoPercentual).toBe(100);
  });
  it("dois iguais dão 5000 e alerta nos dois", () => {
    const r = consolidar([c("1", "1", 100), c("2", "2", 100)]);
    expect(r.indiceHHI).toBe(5000);
    expect(r.fornecedores.every((f) => f.alertaConcentracao)).toBe(true);
  });
  it("30% exato não alerta; acima alerta", () => {
    expect(consolidar([c("1", "1", 30), c("2", "2", 70)]).fornecedores.find((f) => f.cnpj === "1")!.alertaConcentracao).toBe(false);
    expect(consolidar([c("1", "1", "30.01"), c("2", "2", 69.99)]).fornecedores.find((f) => f.cnpj === "1")!.alertaConcentracao).toBe(true);
  });
  it("faixas nos limites", () => {
    expect(faixaHHI(1499.99)).toBe("baixa");
    expect(faixaHHI(1500)).toBe("moderada");
    expect(faixaHHI(2500)).toBe("moderada");
    expect(faixaHHI(2500.01)).toBe("alta");
  });
  it("centavos arredondados sem erro de ponto flutuante", () => {
    const r = consolidar([c("1", "1", "0.1"), c("2", "1", "0.2"), c("3", "1", "1234567.89")]);
    expect(r.fornecedores[0]!.valorTotalCentavos).toBe(123456789 + 30);
    expect(r.valorTotalCentavos).toBe(123456819);
  });
  it("normaliza CNPJ só dígitos", () => {
    expect(normalizarCnpj("12.345.678/0001-90")).toBe("12345678000190");
    expect(consolidar([c("1", "12.345.678/0001-90", 1)]).fornecedores[0]!.cnpj).toBe("12345678000190");
  });
  it("conta aditivos, acréscimo, penalidades não canceladas e ocorrências abertas; ignora órfãos", () => {
    const r = consolidar(
      [c("1", "1", 100), c("2", "2", 300)],
      [{ contratoId: "1", tipo: "acrescimo", valor: "10.5" }, { contratoId: "1", tipo: "prorrogacao", valor: 0 }, { contratoId: "x", tipo: "acrescimo", valor: 9 }],
      [{ contratoId: "1", situacao: "aprovada" }, { contratoId: "1", situacao: "cancelada" }],
      [{ contratoId: "1", status: "aberta" }, { contratoId: "1", status: "resolvida" }],
    );
    const f = r.fornecedores.find((x) => x.cnpj === "1")!;
    expect(f).toMatchObject({ aditivos: 2, valorAcrescidoCentavos: 1050, penalidades: 1, ocorrenciasAbertas: 1, participacaoPercentual: 25 });
    expect(r.fornecedores[0]!.cnpj).toBe("2");
    expect(r.indiceHHI).toBe(6250);
  });
  it("lista vazia", () => {
    const r = consolidar([]);
    expect(r).toMatchObject({ indiceHHI: 0, faixa: "baixa", valorTotalCentavos: 0 });
  });
});
