// Matriz de riscos da execução do contrato: pontuação, nível, mapa de calor 5x5 e validação de entrada.
export const ALOCACOES_RISCO = ["contratante", "contratada", "compartilhado"] as const;
export type AlocacaoRisco = (typeof ALOCACOES_RISCO)[number];
export const SITUACOES_RISCO = ["aberto", "mitigado", "materializado", "encerrado"] as const;
export type SituacaoRisco = (typeof SITUACOES_RISCO)[number];
export type NivelRisco = "baixo" | "medio" | "alto" | "critico";

export const ROTULO_NIVEL: Record<NivelRisco, string> = { baixo: "Baixo", medio: "Médio", alto: "Alto", critico: "Crítico" };
export const ROTULO_ALOCACAO: Record<AlocacaoRisco, string> = { contratante: "Contratante", contratada: "Contratada", compartilhado: "Compartilhado" };
export const ROTULO_SITUACAO: Record<SituacaoRisco, string> = { aberto: "Aberto", mitigado: "Mitigado", materializado: "Materializado", encerrado: "Encerrado" };

const escala = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 5;

/** Pontuação = probabilidade x impacto (1 a 25). Fora da escala 1..5 lança erro. */
export function pontuacaoRisco(probabilidade: number, impacto: number): number {
  if (!escala(probabilidade) || !escala(impacto)) throw new RangeError("Probabilidade e impacto vão de 1 a 5.");
  return probabilidade * impacto;
}

/** 1 a 4 baixo, 5 a 9 médio, 10 a 14 alto, 15 a 25 crítico. */
export function nivelRisco(probabilidade: number, impacto: number): NivelRisco {
  const p = pontuacaoRisco(probabilidade, impacto);
  return p >= 15 ? "critico" : p >= 10 ? "alto" : p >= 5 ? "medio" : "baixo";
}

/** Risco que ainda exige atenção: alto ou crítico e em situação aberta. */
export function exigeAtencao(r: { probabilidade: number; impacto: number; situacao: string }): boolean {
  if (r.situacao !== "aberto") return false;
  const n = nivelRisco(r.probabilidade, r.impacto);
  return n === "alto" || n === "critico";
}

export interface CelulaMapa { probabilidade: number; impacto: number; nivel: NivelRisco; quantidade: number }

/** Mapa 5x5: linhas da probabilidade 5 (topo) até 1; colunas do impacto 1 a 5. Conta só riscos não encerrados. */
export function mapaCalor(riscos: { probabilidade: number; impacto: number; situacao?: string }[]): CelulaMapa[][] {
  const linhas: CelulaMapa[][] = [];
  for (let p = 5; p >= 1; p--) {
    const linha: CelulaMapa[] = [];
    for (let i = 1; i <= 5; i++) {
      const quantidade = riscos.filter((r) => r.probabilidade === p && r.impacto === i && r.situacao !== "encerrado").length;
      linha.push({ probabilidade: p, impacto: i, nivel: nivelRisco(p, i), quantidade });
    }
    linhas.push(linha);
  }
  return linhas;
}

type Corpo = Record<string, unknown> | null | undefined;
const texto = (v: unknown, max: number): string | null | undefined => {
  if (v === undefined) return undefined;
  if (v === null) return null;
  const t = String(v).trim().slice(0, max);
  return t === "" ? null : t;
};

export type NovoRisco = { ok: true; descricao: string; causa: string | null; consequencia: string | null; probabilidade: number; impacto: number; alocacao: AlocacaoRisco; resposta: string | null; responsavel: string | null; situacao: SituacaoRisco } | { ok: false; erro: string };

export function validarRisco(corpo: Corpo): NovoRisco {
  const c = corpo ?? {};
  const descricao = texto(c.descricao, 500);
  if (!descricao) return { ok: false, erro: "Descreva o risco." };
  if (!escala(c.probabilidade)) return { ok: false, erro: "Probabilidade deve ser de 1 a 5." };
  if (!escala(c.impacto)) return { ok: false, erro: "Impacto deve ser de 1 a 5." };
  if (!(ALOCACOES_RISCO as readonly string[]).includes(String(c.alocacao))) return { ok: false, erro: "Alocação inválida." };
  const situacao = c.situacao === undefined ? "aberto" : String(c.situacao);
  if (!(SITUACOES_RISCO as readonly string[]).includes(situacao)) return { ok: false, erro: "Situação inválida." };
  return {
    ok: true, descricao, causa: texto(c.causa, 1000) ?? null, consequencia: texto(c.consequencia, 1000) ?? null,
    probabilidade: c.probabilidade, impacto: c.impacto, alocacao: c.alocacao as AlocacaoRisco,
    resposta: texto(c.resposta, 1000) ?? null, responsavel: texto(c.responsavel, 160) ?? null, situacao: situacao as SituacaoRisco,
  };
}

export type AtualizacaoRisco = { ok: true; campos: Partial<Omit<Extract<NovoRisco, { ok: true }>, "ok">> } | { ok: false; erro: string };

/** Atualização parcial. "restrito" limita aos campos que o fiscal pode mudar (situação e resposta). */
export function validarAtualizacao(corpo: Corpo, restrito: boolean): AtualizacaoRisco {
  const c = corpo ?? {};
  const permitidos = restrito ? ["situacao", "resposta"] : ["descricao", "causa", "consequencia", "probabilidade", "impacto", "alocacao", "resposta", "responsavel", "situacao"];
  const enviados = Object.keys(c).filter((k) => c[k] !== undefined);
  if (enviados.length === 0) return { ok: false, erro: "Nada para atualizar." };
  const fora = enviados.find((k) => !permitidos.includes(k));
  if (fora) return { ok: false, erro: restrito ? "O fiscal só altera situação e resposta." : `Campo não permitido: ${fora}.` };
  const campos: Record<string, unknown> = {};
  if (c.descricao !== undefined) { const d = texto(c.descricao, 500); if (!d) return { ok: false, erro: "Descreva o risco." }; campos.descricao = d; }
  for (const k of ["causa", "consequencia", "resposta", "responsavel"] as const) {
    if (c[k] !== undefined) campos[k] = texto(c[k], k === "responsavel" ? 160 : 1000);
  }
  if (c.probabilidade !== undefined) { if (!escala(c.probabilidade)) return { ok: false, erro: "Probabilidade deve ser de 1 a 5." }; campos.probabilidade = c.probabilidade; }
  if (c.impacto !== undefined) { if (!escala(c.impacto)) return { ok: false, erro: "Impacto deve ser de 1 a 5." }; campos.impacto = c.impacto; }
  if (c.alocacao !== undefined) { if (!(ALOCACOES_RISCO as readonly string[]).includes(String(c.alocacao))) return { ok: false, erro: "Alocação inválida." }; campos.alocacao = c.alocacao; }
  if (c.situacao !== undefined) { if (!(SITUACOES_RISCO as readonly string[]).includes(String(c.situacao))) return { ok: false, erro: "Situação inválida." }; campos.situacao = c.situacao; }
  return { ok: true, campos };
}
