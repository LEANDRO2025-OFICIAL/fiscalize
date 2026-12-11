import type { Documento } from "../planejamento/tipos";
import { formatarCentavos, type CalculoReajuste } from ".";

export const TITULO_MINUTA_APOSTILA = "Minuta de termo de apostilamento";

export function gerarMinutaApostila(dados: CalculoReajuste & {
  numeroContrato: string;
  objeto: string;
  contratada: string;
}): Documento {
  const data = (iso: string) => iso.split("-").reverse().join("/");
  const decimal = (n: string) => n.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "").replace(".", ",");
  const fundamento = "[PREENCHER referência legal a conferir]";
  return {
    titulo: TITULO_MINUTA_APOSTILA,
    aviso: "Minuta sujeita à conferência dos dados, do cálculo e da fundamentação.",
    secoes: [
      { id: "1", titulo: "Identificação do contrato", obrigatoria: true, pendente: false,
        texto: `Contrato ${dados.numeroContrato}\n\nContratada: ${dados.contratada}\n\nObjeto: ${dados.objeto}` },
      { id: "2", titulo: "Fundamentação", obrigatoria: true, pendente: true, texto: fundamento },
      { id: "3", titulo: "Memória de cálculo do reajuste", obrigatoria: true, pendente: false,
        texto: [
          `Data-base do orçamento: ${data(dados.dataBase)}`,
          `Anualidade completada em: ${data(dados.anualidade)}`,
          `Índice: ${dados.indice}`,
          `Número-índice inicial: ${decimal(dados.indiceInicial)}`,
          `Número-índice final: ${decimal(dados.indiceFinal)}`,
          `Variação: ${decimal(dados.percentual)}%`,
          `Saldo anterior e reajustado: ${formatarCentavos(dados.saldoAnteriorCentavos)} e ${formatarCentavos(dados.saldoNovoCentavos)}`,
          `Valor global anterior e reajustado: ${formatarCentavos(dados.valorAnteriorCentavos)} e ${formatarCentavos(dados.valorNovoCentavos)}`,
        ].join("\n\n") },
    ],
    pendencias: [],
  };
}
