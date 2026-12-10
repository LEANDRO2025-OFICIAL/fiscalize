// Controle do limite de acréscimos e supressões por aditivo (art. 125 da Lei 14.133/2021).
// Puro e determinístico. Cálculo em centavos inteiros; acréscimos e supressões somados separadamente.

export type AditivoLimite = { tipo: string; valor: number | string };
export type SituacaoLimite = "ok" | "atencao" | "excedido";

export type EntradaLimite = {
  valorInicial: number | string;
  aditivos: AditivoLimite[];
  reforma: boolean;
};

export type ResultadoLimite = {
  acrescimos: number;
  supressoes: number;
  percAcrescimo: number;
  percSupressao: number;
  limiteAcrescimo: 25 | 50;
  limiteSupressao: 25;
  situacaoAcrescimo: SituacaoLimite;
  situacaoSupressao: SituacaoLimite;
  saldoAcrescimo: number;
  saldoSupressao: number;
};

/** Tipos de aditivo que contam como acréscimo. Prazo, acerto e outros não contam. */
export const TIPOS_ACRESCIMO = ["acrescimo"] as const;
/** Tipos de aditivo que contam como supressão. */
export const TIPOS_SUPRESSAO = ["reducao"] as const;

export const LIMITE_PADRAO = 25;
export const LIMITE_REFORMA = 50;
export const FRACAO_ATENCAO = 80;

export function paraCentavos(v: number | string): number {
  const n = typeof v === "string" ? Number(v.trim().replace(",", ".")) : v;
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

function situacao(somaCent: number, baseCent: number, limite: number): SituacaoLimite {
  if (baseCent <= 0 || somaCent <= 0) return "ok";
  // comparações em inteiros: soma/base*100 vs limite
  if (somaCent * 100 > limite * baseCent) return "excedido";
  if (somaCent * 100 * 100 >= FRACAO_ATENCAO * limite * baseCent) return "atencao";
  return "ok";
}

function perc(somaCent: number, baseCent: number): number {
  if (baseCent <= 0) return 0;
  return Math.round((somaCent * 10000) / baseCent) / 100;
}

export function calcularLimiteAlteracoes(e: EntradaLimite): ResultadoLimite {
  const base = Math.max(0, paraCentavos(e.valorInicial));
  let acr = 0;
  let sup = 0;
  for (const a of e.aditivos) {
    const c = Math.abs(paraCentavos(a.valor));
    if ((TIPOS_ACRESCIMO as readonly string[]).includes(a.tipo)) acr += c;
    else if ((TIPOS_SUPRESSAO as readonly string[]).includes(a.tipo)) sup += c;
  }
  const limiteAcrescimo = e.reforma ? LIMITE_REFORMA : LIMITE_PADRAO;
  const limiteSupressao = LIMITE_PADRAO;
  const teto = (l: number) => Math.floor((base * l) / 100);
  return {
    acrescimos: acr / 100,
    supressoes: sup / 100,
    percAcrescimo: perc(acr, base),
    percSupressao: perc(sup, base),
    limiteAcrescimo,
    limiteSupressao,
    situacaoAcrescimo: situacao(acr, base, limiteAcrescimo),
    situacaoSupressao: situacao(sup, base, limiteSupressao),
    saldoAcrescimo: (teto(limiteAcrescimo) - acr) / 100,
    saldoSupressao: (teto(limiteSupressao) - sup) / 100,
  };
}

export function textoAlertaExcedido(r: ResultadoLimite): string | null {
  const partes: string[] = [];
  if (r.situacaoAcrescimo === "excedido") partes.push(`acréscimos em ${r.percAcrescimo.toLocaleString("pt-BR")}% do valor inicial (limite de ${r.limiteAcrescimo}%)`);
  if (r.situacaoSupressao === "excedido") partes.push(`supressões em ${r.percSupressao.toLocaleString("pt-BR")}% do valor inicial (limite de ${r.limiteSupressao}%)`);
  if (partes.length === 0) return null;
  return `Atenção: com este aditivo, o contrato soma ${partes.join(" e ")}, acima do limite do art. 125 da Lei 14.133/2021. O aditivo foi registrado; a decisão é do gestor. Confira a base de cálculo (valor inicial atualizado) e a natureza da alteração.`;
}

/** Reforma de edifício ou de equipamento: vale o cadastro do contrato; a simulação da tela só liga, nunca desliga. */
export function reformaEfetiva(cadastro: boolean | null | undefined, simulacao = false): boolean {
  return cadastro === true || simulacao === true;
}
