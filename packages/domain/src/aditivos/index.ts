// Controle do limite de acréscimos e supressões por aditivo (art. 125 da Lei 14.133/2021).
// Puro e determinístico. Cálculo em centavos inteiros; acréscimos e supressões somados separadamente.

export type AditivoLimite = {
  tipo: string;
  valor?: number | string;
  acrescimoCentavos?: number | null;
  supressaoCentavos?: number | null;
};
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
    if (a.acrescimoCentavos != null || a.supressaoCentavos != null) {
      acr += a.acrescimoCentavos ?? 0;
      sup += a.supressaoCentavos ?? 0;
      continue;
    }
    const c = Math.abs(paraCentavos(a.valor ?? 0));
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
  return `A soma das alterações indica ${partes.join(" e ")}, acima do limite do art. 125 da Lei 14.133/2021. Confira a base de cálculo e a natureza das alterações antes de decidir.`;
}

/** Reforma de edifício ou de equipamento: vale o cadastro do contrato; a simulação da tela só liga, nunca desliga. */
export function reformaEfetiva(cadastro: boolean | null | undefined, simulacao = false): boolean {
  return cadastro === true || simulacao === true;
}


export const ROTULOS_TIPO_ADITIVO: Record<string, string> = {
  prazo: "Prazo",
  valor: "Valor",
  prazo_e_valor: "Prazo e valor",
  qualitativo: "Qualitativo",
  prorrogacao: "Prorrogação",
  acrescimo: "Acréscimo",
  reducao: "Redução",
  reforma: "Reforma",
  acerto: "Acerto",
  outro: "Outro",
};

type AlteracaoVigencia = {
  numero: number;
  vigenciaFim: string | null;
  situacao?: "proposto" | "formalizado" | null;
  dataPublicacao?: string | null;
  dataAssinatura?: string | null;
};

export function ultimaAlteracaoVigencia<T extends AlteracaoVigencia>(registros: readonly T[], referencia?: string): (T & { vigenciaFim: string }) | undefined {
  let ultima: (T & { vigenciaFim: string }) | undefined;
  for (const a of registros) {
    const formalizado = a.situacao === "formalizado" || (a.situacao == null && !!a.dataPublicacao);
    const dataEfeito = a.situacao === "formalizado" ? a.dataAssinatura : a.dataPublicacao;
    if (referencia && dataEfeito && dataEfeito > referencia) continue;
    if (!formalizado || !a.vigenciaFim) continue;
    const assinatura = a.dataAssinatura ?? a.dataPublicacao ?? "";
    const ultimaAssinatura = ultima?.dataAssinatura ?? ultima?.dataPublicacao ?? "";
    if (!ultima || assinatura > ultimaAssinatura || (assinatura === ultimaAssinatura && a.numero > ultima.numero)) {
      ultima = { ...a, vigenciaFim: a.vigenciaFim };
    }
  }
  return ultima;
}

/** A formalização preserva a proposta na trilha e conta uma vez no acumulado. */
export function termosAtuais<T extends { id: string; propostaId?: string | null }>(registros: readonly T[]): T[] {
  const substituidos = new Set(registros.map((a) => a.propostaId));
  return registros.filter((a) => !substituidos.has(a.id));
}
