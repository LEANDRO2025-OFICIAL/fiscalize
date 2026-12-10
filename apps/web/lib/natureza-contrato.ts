// Campos de natureza do contrato (migração 0021): contínuo (sim, não ou não informado) e reforma de
// edifício ou de equipamento. Validação do corpo da requisição, compartilhada pelo cadastro e pela edição.

export type ContinuoEntrada = "sim" | "nao" | "nao_informado";

export type NaturezaValidada =
  | { ok: true; continuo: boolean | null; reforma: boolean }
  | { ok: false; erro: string };

/** Aceita "sim" | "nao" | "nao_informado" (e booleano/nulo); qualquer outro valor é recusado. Ausente = não informado. */
export function validarNatureza(corpo: Record<string, unknown> | null | undefined): NaturezaValidada {
  const c = corpo?.continuo;
  let continuo: boolean | null;
  if (c === undefined || c === null || c === "" || c === "nao_informado") continuo = null;
  else if (c === "sim" || c === true) continuo = true;
  else if (c === "nao" || c === false) continuo = false;
  else return { ok: false, erro: "Informe se o serviço ou fornecimento é contínuo: sim, não ou não informado." };
  const r = corpo?.reforma;
  if (r !== undefined && r !== null && typeof r !== "boolean") return { ok: false, erro: "Reforma de edifício ou de equipamento deve ser marcada ou desmarcada." };
  return { ok: true, continuo, reforma: r === true };
}

export const continuoParaEntrada = (c: boolean | null | undefined): ContinuoEntrada => (c === true ? "sim" : c === false ? "nao" : "nao_informado");

export function origemNaturezaPncp(
  evento: { tipo: string; payload: string } | undefined,
  contrato: { continuo: boolean | null; reformaEdificioEquipamento: boolean },
) {
  const semInferencia = { continuo: false, reforma: false };
  if (evento?.tipo !== "criacao") return semInferencia;

  try {
    const p = JSON.parse(evento.payload) as {
      origem?: string;
      continuo?: boolean | null;
      reformaEdificioEquipamento?: boolean;
      naturezaPncp?: { continuoInferido?: boolean; reformaInferida?: boolean };
    } | null;
    if (p?.origem !== "pncp") return semInferencia;

    return {
      continuo: p.naturezaPncp?.continuoInferido === true && contrato.continuo !== null && p.continuo === contrato.continuo,
      reforma: p.naturezaPncp?.reformaInferida === true && contrato.reformaEdificioEquipamento && p.reformaEdificioEquipamento === true,
    };
  } catch {
    return semInferencia;
  }
}
