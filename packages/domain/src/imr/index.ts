// Instrumento de Medição de Resultado (IMR), motor puro. Só calcula SUGESTÃO de glosa; a decisão é do gestor.
// Faixa: { ate_percentual_atendido, fator }. O percentual apurado cai na primeira faixa (ordem crescente)
// cujo limite seja maior ou igual a ele. Valores monetários em centavos inteiros.

export type Faixa = { ate_percentual_atendido: number; fator: number };
export type ResultadoFaixas = { ok: true; faixas: Faixa[] } | { ok: false; erro: string };

/** Valida e normaliza as faixas: limites estritamente crescentes em 0..100, último limite igual a 100, fator entre 0 e 1. */
export function validarFaixas(entrada: unknown): ResultadoFaixas {
  if (!Array.isArray(entrada) || entrada.length === 0) return { ok: false, erro: "Informe ao menos uma faixa." };
  if (entrada.length > 20) return { ok: false, erro: "No máximo 20 faixas." };
  const faixas: Faixa[] = [];
  for (const [i, bruto] of entrada.entries()) {
    const f = bruto as Record<string, unknown> | null;
    const ate = typeof f?.ate_percentual_atendido === "number" ? f.ate_percentual_atendido : NaN;
    const fator = typeof f?.fator === "number" ? f.fator : NaN;
    if (!Number.isFinite(ate) || ate < 0 || ate > 100) return { ok: false, erro: `Faixa ${i + 1}: o limite de percentual deve estar entre 0 e 100.` };
    if (!Number.isFinite(fator) || fator < 0 || fator > 1) return { ok: false, erro: `Faixa ${i + 1}: o fator deve estar entre 0 e 1.` };
    if (i > 0 && ate <= faixas[i - 1]!.ate_percentual_atendido) return { ok: false, erro: `Faixa ${i + 1}: os limites devem ser estritamente crescentes.` };
    faixas.push({ ate_percentual_atendido: ate, fator });
  }
  if (faixas[faixas.length - 1]!.ate_percentual_atendido !== 100) return { ok: false, erro: "A última faixa deve terminar em 100%." };
  return { ok: true, faixas };
}

/** Fator do indicador para o percentual atendido (0..100). Lança erro se faixas ou percentual forem inválidos. */
export function fatorIndicador(faixas: readonly Faixa[], percentualAtendido: number): number {
  if (!Number.isFinite(percentualAtendido) || percentualAtendido < 0 || percentualAtendido > 100) throw new Error("percentual fora de 0 a 100");
  const v = validarFaixas(faixas);
  if (!v.ok) throw new Error(v.erro);
  return v.faixas.find((f) => percentualAtendido <= f.ate_percentual_atendido)!.fator;
}

/** Média dos fatores ponderada pelo peso, arredondada a 4 casas (meio para cima). Sem indicadores, fator 1 (nenhuma sugestão). */
export function fatorGlobal(itens: ReadonlyArray<{ peso: number; fator: number }>): number {
  if (itens.length === 0) return 1;
  let somaPesos = 0;
  let somaPonderada = 0;
  for (const i of itens) {
    if (!Number.isFinite(i.peso) || i.peso <= 0) throw new Error("peso deve ser maior que zero");
    if (!Number.isFinite(i.fator) || i.fator < 0 || i.fator > 1) throw new Error("fator fora de 0 a 1");
    somaPesos += i.peso;
    somaPonderada += i.peso * i.fator;
  }
  return Math.round((somaPonderada / somaPesos) * 10_000 + 1e-9) / 10_000;
}

/** Glosa sugerida em centavos: valorMedido x (1 - fatorGlobal), arredondada ao centavo (meio para cima). */
export function glosaImrCentavos(valorMedidoCentavos: number, fatorGlobalValor: number): number {
  if (!Number.isSafeInteger(valorMedidoCentavos) || valorMedidoCentavos < 0) throw new Error("valor medido deve ser centavos inteiros não negativos");
  if (!Number.isFinite(fatorGlobalValor) || fatorGlobalValor < 0 || fatorGlobalValor > 1) throw new Error("fator global fora de 0 a 1");
  const bp = Math.round(fatorGlobalValor * 10_000); // pontos-base inteiros evitam erro de ponto flutuante
  return Math.floor((valorMedidoCentavos * (10_000 - bp) + 5_000) / 10_000);
}

export type ApuracaoEntrada = { peso: number; faixas: readonly Faixa[]; percentualAtendido: number };
export type SugestaoImr = { fator: number; glosaCentavos: number };

/** Atalho: fator global dos indicadores apurados e a glosa sugerida sobre o valor medido (centavos). */
export function sugestaoImr(apuracoes: readonly ApuracaoEntrada[], valorMedidoCentavos: number): SugestaoImr {
  const fator = fatorGlobal(apuracoes.map((a) => ({ peso: a.peso, fator: fatorIndicador(a.faixas, a.percentualAtendido) })));
  return { fator, glosaCentavos: glosaImrCentavos(valorMedidoCentavos, fator) };
}

export const TEXTO_SUGESTAO_IMR = "Sugestão de glosa pelo IMR, sujeita à decisão do gestor";
