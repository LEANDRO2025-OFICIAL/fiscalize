export interface Previsao {
  competencia: string;
  percentualFisicoPrevisto: string;
  valorPrevisto: string;
}

export interface MedicaoCronograma {
  competencia: string;
  situacao: string;
  valorLiquido: string;
}

type Validacao = { ok: true; previsoes: Previsao[] } | { ok: false; erro: string };
export type StatusCronograma = "em_dia" | "atrasado" | "adiantado";

const COMPETENCIA = /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/;
const DECIMAL = /^\d{1,16}(?:\.\d{1,2})?$/;

function decimal(valor: unknown): string | null {
  if (typeof valor !== "string" && typeof valor !== "number") return null;
  const texto = String(valor).trim().replace(",", ".");
  return DECIMAL.test(texto) ? texto : null;
}

function centesimos(valor: string): bigint {
  const [inteiro, fracao = ""] = valor.split(".");
  return BigInt(inteiro!) * 100n + BigInt(fracao.padEnd(2, "0")) * (inteiro!.startsWith("-") ? -1n : 1n);
}

export function validarCronograma(previsoes: unknown, valorGlobal: string): Validacao {
  if (!Array.isArray(previsoes)) {
    return { ok: false, erro: "Informe a lista de competências do cronograma." };
  }

  const linhas: Previsao[] = [];
  const competencias = new Set<string>();
  let totalFisico = 0n;
  let totalFinanceiro = 0n;
  for (const linha of previsoes) {
    const competencia = linha?.competencia;
    if (typeof competencia !== "string" || competencia.length !== 7 || !COMPETENCIA.test(competencia)) {
      return { ok: false, erro: "Informe uma competência válida no formato AAAA-MM." };
    }
    if (competencias.has(competencia)) {
      return { ok: false, erro: `A competência ${competencia} aparece mais de uma vez.` };
    }
    const percentual = decimal(linha.percentualFisicoPrevisto);
    const valor = decimal(linha.valorPrevisto);
    if (percentual === null || valor === null) {
      return { ok: false, erro: "Informe percentuais e valores não negativos com até duas casas decimais." };
    }

    totalFisico += centesimos(percentual);
    totalFinanceiro += centesimos(valor);
    competencias.add(competencia);
    linhas.push({ competencia, percentualFisicoPrevisto: percentual, valorPrevisto: valor });
  }

  if (totalFisico > 10000n) {
    return { ok: false, erro: "O percentual físico acumulado deve ser de até 100%." };
  }
  if (totalFinanceiro > centesimos(valorGlobal)) {
    return { ok: false, erro: "O total previsto deve respeitar o valor global do contrato." };
  }
  return { ok: true, previsoes: linhas };
}

/** Curva S por competência. O físico realizado é estimado pelo líquido aprovado sobre o valor global. */
export function compararCronograma(
  previsoes: readonly Previsao[], medicoes: readonly MedicaoCronograma[], valorGlobal: string,
) {
  if (previsoes.length === 0) return [];

  const plano = new Map(previsoes.map((p) => [p.competencia, p]));
  const realizado = new Map<string, bigint>();
  for (const m of medicoes) {
    if (m.situacao !== "aprovada") continue;
    const competencia = m.competencia.slice(0, 7);
    realizado.set(competencia, (realizado.get(competencia) ?? 0n) + centesimos(m.valorLiquido));
  }

  const global = centesimos(valorGlobal);
  const competencias = [...new Set([...plano.keys(), ...realizado.keys()])].sort();
  let fisicoPrevisto = 0n;
  let financeiroPrevisto = 0n;
  let financeiroRealizado = 0n;

  return competencias.map((competencia) => {
    const p = plano.get(competencia);
    const previsto = p ? centesimos(p.valorPrevisto) : 0n;
    const liquido = realizado.get(competencia) ?? 0n;
    fisicoPrevisto += p ? centesimos(p.percentualFisicoPrevisto) : 0n;
    financeiroPrevisto += previsto;
    financeiroRealizado += liquido;

    const percentualRealizado = global > 0n ? Number(financeiroRealizado) / Number(global) * 100 : 0;
    // Compara a razão antes de converter para ponto flutuante para preservar os limites de 5 e 10 p.p.
    const base = global > 0n ? global : 1n;
    const desvio = (global > 0n ? financeiroRealizado * 10000n : 0n) - fisicoPrevisto * base;
    const tolerancia = 500n * base;
    const status: StatusCronograma = desvio < -tolerancia ? "atrasado" : desvio > tolerancia ? "adiantado" : "em_dia";

    return {
      competencia,
      valorPrevisto: Number(previsto) / 100,
      valorRealizado: Number(liquido) / 100,
      desvioFinanceiro: Number(liquido - previsto) / 100,
      valorPrevistoAcumulado: Number(financeiroPrevisto) / 100,
      valorRealizadoAcumulado: Number(financeiroRealizado) / 100,
      desvioFinanceiroAcumulado: Number(financeiroRealizado - financeiroPrevisto) / 100,
      fisicoPrevistoAcumulado: Number(fisicoPrevisto) / 100,
      fisicoRealizadoAcumulado: percentualRealizado,
      desvioFisicoAcumulado: Number(desvio) / Number(base) / 100,
      atrasoSuperiorADezPontos: desvio < -1000n * base,
      status,
    };
  });
}

export type PontoCurvaS = ReturnType<typeof compararCronograma>[number];
