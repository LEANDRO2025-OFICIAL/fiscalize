import { describe, expect, it } from "vitest";
import { inferirNaturezaPncp, type DadosNaturezaPncp } from "./inferir-natureza";

describe("inferirNaturezaPncp", () => {
  it.each<[string, DadosNaturezaPncp, boolean | null, boolean]>([
    ["serviço contínuo no objeto", { categoriaProcesso: { nome: "Serviços" }, objetoContrato: "Contratação de prestação de SERVIÇOS CONTÍNUOS de vigilância" }, true, false],
    ["fornecimento contínuo no tipo", { tipoContrato: { nome: "Fornecimento continuado" }, objetoContrato: "Fornecimento de gases" }, true, false],
    ["obra", { categoriaProcesso: { nome: "Obras" }, objetoContrato: "Pavimentação de vias" }, false, false],
    ["compra em entrega única", { categoriaProcesso: { nome: "Compras" }, objetoContrato: "Aquisição de cadeiras com entrega única" }, false, false],
    ["compra com frequência indeterminada", { categoriaProcesso: { nome: "Compras" }, objetoContrato: "Aquisição de material de expediente" }, null, false],
    ["serviço sem indicação de continuidade", { tipoContrato: { nome: "Contrato" }, objetoContrato: "Manutenção periódica de equipamentos" }, null, false],
    ["reforma de prédio", { objetoContrato: "Execução de obras de reforma do prédio da biblioteca" }, false, true],
    ["reforma de equipamento", { objetoContrato: "Contratação de empresa especializada para reforma de equipamentos de climatização" }, false, true],
    ["insumo para reforma", { objetoContrato: "Aquisição de tintas para reforma do edifício" }, null, false],
    ["projeto para reforma", { objetoContrato: "Elaboração de projeto para reforma de equipamento" }, null, false],
    ["reforma sem identificação do objeto", { objetoContrato: "Reforma e melhorias diversas" }, null, false],
    ["reforma condicional", { objetoContrato: "Reforma de equipamento, se necessária" }, null, false],
    ["conflito entre tipo e objeto", { tipoContrato: "Serviço contínuo", objetoContrato: "Serviço não contínuo de manutenção" }, null, false],
    ["dados ausentes", {}, null, false],
  ])("%s", (_caso, dados, continuo, reformaEdificioEquipamento) => {
    const resultado = inferirNaturezaPncp(dados);
    expect(resultado).toMatchObject({ continuo, reformaEdificioEquipamento });
    expect(resultado.motivo).not.toBe("");
  });
});
