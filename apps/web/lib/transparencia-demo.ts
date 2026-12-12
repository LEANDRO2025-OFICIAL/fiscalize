import { atas, pagamentos, transparencia } from "@contratacao/domain";

export const NOME_PORTAL_DEMO = "Município Fictício de Vale Modelo";

const vigencia = { vigencia_inicio: "2027-02-01", vigencia_fim: "2028-01-31" };
const valoresAta = atas.calcularAta([
  { quantidadeRegistrada: "500", quantidadeConsumida: "150", valorUnitarioCentavos: "3500", unidade: "un" },
]);
const exigivelEm = new Date("2027-05-03T12:00:00Z");
const pagoEm = new Date("2027-05-06T12:00:00Z");
const fila = pagamentos.montarFila([
  { id: "1", fonteRecurso: null, categoria: "bens", exigivelEm, pagoEm: null },
  { id: "2", fonteRecurso: null, categoria: "bens", exigivelEm: new Date("2027-05-04T12:00:00Z"), pagoEm },
], new Date("2027-05-10T12:00:00Z"));

export const registrosDemo: { [S in transparencia.Secao]: transparencia.RegistrosPublicos[S][] } = {
  contratos: [{
    ...vigencia, numero: "CT-DEMO-01", objeto: "Fornecimento de materiais escolares",
    fornecedor: "Editora Modelo Fictícia LTDA", cnpj: "00000000000000", valor_global: "52500.00", situacao: "vigente",
    aditivos: [{ numero: 1, tipo: "valor", assinatura: "2027-04-05", vigenciaFim: null, acrescimo: "250000", supressao: "0", valor: null }],
  }],
  atas: [{
    ...vigencia, numero: "ARP-DEMO-01", ano: 2027, objeto: "Materiais pedagógicos", fornecedor: "Editora Modelo Fictícia LTDA",
    valor_registrado: atas.emReais(valoresAta.valorRegistradoCentavos), valor_utilizado: atas.emReais(valoresAta.valorConsumidoCentavos),
  }],
  pagamentos: fila.flatMap(({ itens }) => itens.map((item) => ({
    posicao: item.posicao?.toString() ?? null,
    contrato: "CT-DEMO-01",
    valor_liquido: "1750.00",
    exigivel_em: item.exigivelEm,
    pago_em: item.pagoEm,
    justificativa: item.pagoEm ? "Prioridade registrada para reposição emergencial de material escolar." : null,
  }))),
};
