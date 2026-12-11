import { dataValida } from "../planejamento/tipos";

export const TIPOS_TERMO = ["prazo", "valor", "prazo_e_valor", "qualitativo"] as const;
const MAX_CENTAVOS = 100_000_000_000_000;

export function validarTermo(corpo: Record<string, unknown>, inicioContrato: string, hoje: string) {
  const { tipo, situacao, novaDataFim, dataAssinatura, acrescimoCentavos, supressaoCentavos } = corpo;
  const objeto = typeof corpo.justificativa === "string" ? corpo.justificativa.trim() : "";
  if (tipo !== "prazo" && tipo !== "valor" && tipo !== "prazo_e_valor" && tipo !== "qualitativo") {
    return { erro: "Tipo de aditivo inválido." };
  }
  if (situacao !== "proposto" && situacao !== "formalizado") return { erro: "Situação do aditivo inválida." };
  if (!objeto || objeto.length > 4000) return { erro: "Informe uma justificativa de até 4.000 caracteres." };
  // Caracteres de controle incompatíveis com XML também impedem a exportação em Word.
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/u.test(objeto)) {
    return { erro: "A justificativa contém caracteres inválidos." };
  }
  const centavosValidos = (v: unknown): v is number =>
    typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= MAX_CENTAVOS;
  const acrescimo = acrescimoCentavos === undefined ? 0 : acrescimoCentavos;
  const supressao = supressaoCentavos === undefined ? 0 : supressaoCentavos;
  if (!centavosValidos(acrescimo) || !centavosValidos(supressao)) {
    return { erro: "Informe valores monetários válidos em centavos." };
  }
  if (tipo === "prazo" && (acrescimo > 0 || supressao > 0)) return { erro: "Um aditivo só de prazo não altera valores." };
  if ((tipo === "valor" || tipo === "prazo_e_valor") && acrescimo + supressao === 0) {
    return { erro: "Informe um acréscimo ou uma supressão." };
  }
  const temFim = novaDataFim != null;
  if (temFim && (typeof novaDataFim !== "string" || !dataValida(novaDataFim) || novaDataFim < inicioContrato || tipo === "valor")) {
    return { erro: "Informe uma nova data de fim de vigência válida para este termo." };
  }
  if (!temFim && (tipo === "prazo" || tipo === "prazo_e_valor")) return { erro: "Informe a nova data de fim de vigência." };
  if (situacao === "formalizado") {
    if (typeof dataAssinatura !== "string" || !dataValida(dataAssinatura) || dataAssinatura < inicioContrato || dataAssinatura > hoje) {
      return { erro: "Informe uma data de assinatura válida entre o início do contrato e hoje." };
    }
    if (typeof novaDataFim === "string" && novaDataFim < dataAssinatura) return { erro: "O fim da vigência não pode anteceder a assinatura do termo." };
  } else if (dataAssinatura != null) {
    return { erro: "A data de assinatura é informada ao registrar um aditivo formalizado." };
  }

  return {
    termo: {
      tipo, situacao, objeto, acrescimoCentavos: acrescimo, supressaoCentavos: supressao,
      dataAssinatura: typeof dataAssinatura === "string" ? dataAssinatura : null,
      vigenciaFim: typeof novaDataFim === "string" ? novaDataFim : null,
    },
  } as const;
}
