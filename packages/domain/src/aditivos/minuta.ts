import type { Documento } from "../planejamento/tipos";
import { ROTULOS_TIPO_ADITIVO } from ".";
import { formatarCentavos } from "../reajuste";

export function gerarMinutaAditivo(dados: {
  numeroContrato: string;
  objetoContrato: string;
  contratada: string;
  contratante: string;
  numero: number;
  tipo: string;
  justificativa: string;
  acrescimoCentavos: number;
  supressaoCentavos: number;
  novaDataFim: string | null;
}): Documento {
  const fundamento = "[PREENCHER referência legal a conferir]";
  return {
    titulo: "Minuta de termo aditivo",
    aviso: "Minuta sujeita à conferência dos dados e da fundamentação.",
    secoes: [
      { id: "1", titulo: "Identificação", obrigatoria: true, pendente: false, texto: [
        `Termo aditivo nº ${dados.numero} ao contrato ${dados.numeroContrato}`,
        `Contratante: ${dados.contratante}`,
        `Contratada: ${dados.contratada}`,
        `Objeto do contrato: ${dados.objetoContrato}`,
      ].join("\n\n") },
      { id: "2", titulo: "Cláusula primeira. Objeto e justificativa", obrigatoria: true, pendente: false,
        texto: `Tipo de alteração: ${ROTULOS_TIPO_ADITIVO[dados.tipo] ?? dados.tipo}\n\n${dados.justificativa}` },
      { id: "3", titulo: "Cláusula segunda. Alterações financeiras", obrigatoria: true, pendente: false, texto: [
        `Acréscimo: ${formatarCentavos(dados.acrescimoCentavos)}`,
        `Supressão: ${formatarCentavos(dados.supressaoCentavos)}`,
      ].join("\n\n") },
      { id: "4", titulo: "Cláusula terceira. Vigência", obrigatoria: true, pendente: false,
        texto: dados.novaDataFim ? `Novo fim da vigência: ${dados.novaDataFim.split("-").reverse().join("/")}` : "Mantém-se o prazo contratado." },
      { id: "5", titulo: "Cláusula quarta. Fundamentação", obrigatoria: true, pendente: true, texto: fundamento },
      { id: "6", titulo: "Cláusula quinta. Ratificação e publicidade", obrigatoria: true, pendente: true, texto: fundamento },
    ],
    pendencias: [],
  };
}
