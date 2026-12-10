// Exportação CSV pura (abre no Excel pt-BR): BOM UTF-8, separador ";", CRLF.
// Neutraliza injeção de fórmula (OWASP CSV injection) em células de texto.

export type ValorCelula = string | number | null | undefined;

export interface ColunaCsv<L> {
  rotulo: string;
  valor: (linha: L) => ValorCelula;
}

const BOM = "﻿";
const GATILHOS_FORMULA = new Set(["=", "+", "-", "@", "\t", "\r"]);

/** Número em formato pt-BR: vírgula decimal, sem separador de milhar. Não finito vira vazio. */
export function formatarNumeroCsv(n: number): string {
  if (!Number.isFinite(n)) return "";
  return String(n).replace(".", ",");
}

/** Data AAAA-MM-DD (ou ISO/Date) em dd/mm/aaaa. Vazio se ausente ou inválida. */
export function formatarDataCsv(d: string | Date | null | undefined): string {
  if (!d) return "";
  if (typeof d === "string") {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
  }
  if (Number.isNaN(d.getTime())) return "";
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getUTCFullYear()}`;
}

/** Texto que começa com gatilho de fórmula recebe apóstrofo à frente. */
export function neutralizarFormula(texto: string): string {
  return texto.length > 0 && GATILHOS_FORMULA.has(texto[0]!) ? `'${texto}` : texto;
}

function escapar(texto: string): string {
  return /[;"\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

function celula(v: ValorCelula): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return escapar(formatarNumeroCsv(v));
  return escapar(neutralizarFormula(v));
}

export function gerarCsv<L>(colunas: ColunaCsv<L>[], linhas: L[]): string {
  const cabecalho = colunas.map((c) => celula(c.rotulo)).join(";");
  const corpo = linhas.map((l) => colunas.map((c) => celula(c.valor(l))).join(";"));
  return BOM + [cabecalho, ...corpo].join("\r\n") + "\r\n";
}
