/** Fuso padrão do órgão: a "data de hoje" de tela, alerta e prazo vale no horário de Brasília, não em UTC. */
export const FUSO_PADRAO = "America/Sao_Paulo";

/** Data de hoje (AAAA-MM-DD) no fuso informado. Pura: o relógio entra por parâmetro. */
export function hojeISO(agora: Date = new Date(), fuso: string = FUSO_PADRAO): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}
