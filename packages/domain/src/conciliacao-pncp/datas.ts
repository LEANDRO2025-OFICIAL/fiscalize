const MS_DIA = 86_400_000;

export function paraDia(iso: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return Number.NaN;
  return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / MS_DIA);
}

export function deDia(dia: number): string {
  return new Date(dia * MS_DIA).toISOString().slice(0, 10);
}

export function dataValida(ano: number, mes: number, dia: number): boolean {
  if (mes < 1 || mes > 12 || dia < 1 || ano < 1900 || ano > 2200) return false;
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

function ehUtil(dia: number, feriados: Set<number>): boolean {
  const dow = new Date(dia * MS_DIA).getUTCDay();
  return dow !== 0 && dow !== 6 && !feriados.has(dia);
}

function setFeriados(feriados: readonly string[] | undefined): Set<number> {
  return new Set((feriados ?? []).map(paraDia).filter((n) => !Number.isNaN(n)));
}

export function somarDiasUteis(inicio: string, n: number, feriados?: readonly string[]): string {
  const fer = setFeriados(feriados);
  let dia = paraDia(inicio);
  let restante = n;
  while (restante > 0) {
    dia += 1;
    if (ehUtil(dia, fer)) restante -= 1;
  }
  return deDia(dia);
}

export function diasUteisEntre(inicioExclusivo: string, fimInclusivo: string, feriados?: readonly string[]): number {
  const fer = setFeriados(feriados);
  const a = paraDia(inicioExclusivo);
  const b = paraDia(fimInclusivo);
  let n = 0;
  for (let d = a + 1; d <= b; d++) if (ehUtil(d, fer)) n += 1;
  return n;
}

export const PRAZO_DIAS_UTEIS = { licitacao: 20, contratacao_direta: 10, outro: 20 } as const;

export function prazoLimitePncp(
  dataAssinatura: string,
  modalidade: keyof typeof PRAZO_DIAS_UTEIS,
  feriados?: readonly string[],
): string {
  return somarDiasUteis(dataAssinatura, PRAZO_DIAS_UTEIS[modalidade], feriados);
}
