import { diasEntre } from "./tipos";

export type TipoFonte = "painel_precos" | "contratacao_similar" | "midia_especializada" | "fornecedor" | "nota_fiscal";

export interface Cotacao {
  fonte: string;
  tipo: TipoFonte;
  valor: number;
  data: string;
}

export type MetodoPreco = "media" | "mediana" | "menor";

export interface OpcoesPrecos {
  hoje: string;
  metodo?: MetodoPreco;
  /** Outlier: acima de (1+limiteAcima) x mediana dos demais. Padrão 0,5. */
  limiteAcima?: number;
  /** Outlier: abaixo de (1-limiteAbaixo) x mediana dos demais. Padrão 0,5. */
  limiteAbaixo?: number;
  /** Validade (dias) para fornecedor e contratação similar. Padrão 365; conferir regulamento municipal. */
  validadeDias?: number;
  /** CV máximo (%) antes do alerta de heterogeneidade. Padrão 25. */
  cvMaximo?: number;
  minimoCotacoes?: number;
}

export interface Excluida {
  cotacao: Cotacao;
  motivo: "vencida" | "outlier_acima" | "outlier_abaixo";
  detalhe: string;
}

export interface AnalisePrecos {
  metodo: MetodoPreco;
  estimativa: number | null;
  media: number | null;
  mediana: number | null;
  menor: number | null;
  maior: number | null;
  coeficienteVariacao: number | null;
  consideradas: Cotacao[];
  excluidas: Excluida[];
  alertas: string[];
  criterios: string;
  fundamento: string;
  aviso: string;
}

export const REFERENCIA_PRECOS =
  "Lei 14.133/2021, art. 23, §1º (parâmetros de preço; priorização de fontes públicas) e IN SEGES/ME 65/2021 (referência); conferir regulamento municipal.";

const mediana = (v: number[]): number => {
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
};


export function analisarPrecos(cotacoes: Cotacao[], opcoes: OpcoesPrecos): AnalisePrecos {
  const metodo = opcoes.metodo ?? "mediana";
  const acima = opcoes.limiteAcima ?? 0.5;
  const abaixo = opcoes.limiteAbaixo ?? 0.5;
  const validade = opcoes.validadeDias ?? 365;
  const cvMax = opcoes.cvMaximo ?? 25;
  const minimo = opcoes.minimoCotacoes ?? 3;
  const excluidas: Excluida[] = [];
  const alertas: string[] = [];

  const vigentes = cotacoes.filter((c) => {
    const sujeita = c.tipo === "fornecedor" || c.tipo === "contratacao_similar";
    const idade = diasEntre(c.data, opcoes.hoje);
    if (sujeita && idade > validade) {
      excluidas.push({ cotacao: c, motivo: "vencida", detalhe: `Cotação com ${idade} dias (limite de ${validade}).` });
      return false;
    }
    return true;
  });

  const consideradas: Cotacao[] = [];
  vigentes.forEach((c, i) => {
    const outros = vigentes.filter((_, j) => j !== i).map((x) => x.valor);
    if (outros.length < 2) return void consideradas.push(c);
    const ref = mediana(outros);
    if (c.valor > ref * (1 + acima))
      excluidas.push({ cotacao: c, motivo: "outlier_acima", detalhe: `Valor ${Math.round((c.valor / ref - 1) * 100)}% acima da mediana dos demais.` });
    else if (c.valor < ref * (1 - abaixo))
      excluidas.push({ cotacao: c, motivo: "outlier_abaixo", detalhe: `Valor ${Math.round((1 - c.valor / ref) * 100)}% abaixo da mediana dos demais.` });
    else consideradas.push(c);
  });

  const v = consideradas.map((c) => c.valor);
  const n = v.length;
  const media = n ? v.reduce((a, b) => a + b, 0) / n : null;
  const med = n ? mediana(v) : null;
  const menor = n ? Math.min(...v) : null;
  const maior = n ? Math.max(...v) : null;
  let cv: number | null = null;
  if (media !== null && n > 1 && media > 0) {
    const dp = Math.sqrt(v.reduce((s, x) => s + (x - media) ** 2, 0) / (n - 1));
    cv = (dp / media) * 100;
  } else if (n === 1) cv = 0;

  if (n < minimo) alertas.push(`Menos de ${minimo} cotações válidas (${n}). Justificar a insuficiência ou ampliar a pesquisa.`);
  const venc = excluidas.filter((e) => e.motivo === "vencida").length;
  if (venc) alertas.push(`${venc} cotação(ões) de fornecedor/contratação similar com mais de ${validade} dias foram desconsideradas (conferir regra de validade no regulamento municipal).`);
  if (cv !== null && cv > cvMax) alertas.push(`Coeficiente de variação de ${cv.toFixed(1)}% acima de ${cvMax}%: amostra heterogênea; revisar fontes.`);
  if (n > 0 && consideradas.every((c) => c.tipo === "fornecedor"))
    alertas.push("Todas as cotações consideradas são de fornecedores; o art. 23, §1º prioriza fontes públicas (painel de preços, contratações similares).");

  const estimativa = n === 0 ? null : metodo === "media" ? media : metodo === "menor" ? menor : med;
  return {
    metodo,
    estimativa,
    media,
    mediana: med,
    menor,
    maior,
    coeficienteVariacao: cv,
    consideradas,
    excluidas,
    alertas,
    criterios: `Outlier: valor > ${Math.round(acima * 100)}% acima ou > ${Math.round(abaixo * 100)}% abaixo da mediana dos demais (parametrizável). Validade de fornecedor/contratação similar: ${validade} dias (parametrizável). CV amostral.`,
    fundamento: REFERENCIA_PRECOS,
    aviso: "Requer revisão humana.",
  };
}
