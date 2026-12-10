import { describe, expect, it } from "vitest";
import { desempenhoFornecedor, type DesempenhoEntrada } from "./index";

const vazio: DesempenhoEntrada = {
  contratos: [], medicoes: [], apuracoes: [], ocorrencias: [], penalidades: [], atrasos: [],
};
const faixas = [{ ate_percentual_atendido: 80, fator: 0.5 }, { ate_percentual_atendido: 100, fator: 1 }];

describe("desempenhoFornecedor", () => {
  it("agrupa contratos por CNPJ e consolida indicadores sem multiplicar os totais", () => {
    const [resumo] = desempenhoFornecedor({
      contratos: [
        { id: "a", fornecedorNome: "Empresa Fictícia", fornecedorCnpj: "00.000.000/0000-00", valorGlobal: "100.05" },
        { id: "b", fornecedorNome: "Empresa Fictícia", fornecedorCnpj: "00000000000000", valorGlobal: "200.06" },
      ],
      medicoes: [
        { contratoId: "a", valorGlosa: "10.10" },
        { contratoId: "b", valorGlosa: "9.95" },
        { contratoId: "fora", valorGlosa: "800.00" },
      ],
      apuracoes: [
        { contratoId: "a", peso: "3", faixas, percentualAtendido: "80", quantidade: 2 },
        { contratoId: "b", peso: "2", faixas, percentualAtendido: "100", quantidade: 1 },
      ],
      ocorrencias: [{ contratoId: "a", quantidade: 4 }, { contratoId: "b", quantidade: 1 }],
      penalidades: [
        { contratoId: "a", tipo: "Multa", quantidade: 2 },
        { contratoId: "b", tipo: "Multa ", quantidade: 2 },
        { contratoId: "b", tipo: "Advertência", quantidade: 1 },
      ],
      atrasos: [{ contratoId: "a", dias: 17, quantidade: 3 }, { contratoId: "b", dias: 1, quantidade: 1 }],
    });

    expect(resumo).toEqual({
      contratoReferencia: "a", nome: "Empresa Fictícia", documento: "00000000000000", contratos: 2,
      valorGlobalCentavos: 30011, glosasCentavos: 2005, fatorImr: 0.625, ocorrencias: 5,
      penalidadesPorTipo: [{ tipo: "Advertência", quantidade: 1 }, { tipo: "Multa", quantidade: 4 }],
      atrasoMedioDias: 4.5,
    });
  });

  it("oculta CPF e mantém pessoas distintas mesmo com o mesmo nome e documento exibido", () => {
    const primeiro = { id: "a", fornecedorNome: "Pessoa Fictícia 000.000.000-00", fornecedorCnpj: "000.000.000-00", valorGlobal: 20 };
    const lista = desempenhoFornecedor({
      ...vazio,
      contratos: [
        primeiro,
        { ...primeiro, id: "b", fornecedorCnpj: "00000000000" },
        { ...primeiro, id: "c", fornecedorCnpj: "11111111111" },
      ],
      penalidades: [{ contratoId: "a", tipo: "Registro 00000000000", quantidade: 1 }],
    });
    expect(lista).toMatchObject([
      { nome: "Pessoa Fictícia ***.***.***-**", documento: "***.***.***-**", contratos: 2, valorGlobalCentavos: 4000,
        penalidadesPorTipo: [{ tipo: "Registro ***.***.***-**", quantidade: 1 }] },
      { documento: "***.***.***-**", contratos: 1, valorGlobalCentavos: 2000 },
    ]);
  });

  it("distingue ausência de apuração de fator zero e mantém contratos sem documento separados", () => {
    const contrato = { fornecedorNome: "Sem Documento", fornecedorCnpj: "", valorGlobal: 0 };
    const dados = desempenhoFornecedor({
      ...vazio,
      contratos: [{ ...contrato, id: "a" }, { ...contrato, id: "b" }],
      apuracoes: [{ contratoId: "a", peso: 1, faixas: [{ ate_percentual_atendido: 100, fator: 0 }], percentualAtendido: 0, quantidade: 1 }],
    });
    expect(dados).toMatchObject([
      { documento: "", contratos: 1, glosasCentavos: 0, ocorrencias: 0, penalidadesPorTipo: [], fatorImr: 0, atrasoMedioDias: null },
      { documento: "", contratos: 1, fatorImr: null, atrasoMedioDias: null },
    ]);
    expect(desempenhoFornecedor(vazio)).toEqual([]);
  });
});
