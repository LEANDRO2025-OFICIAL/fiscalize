import { type ItemDfd, brl, diasEntre } from "./tipos";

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
  /** Validade (dias) da contratação similar, contada até a data da pesquisa (hoje). Padrão 365 (art. 23, §1º, II). */
  validadeDias?: number;
  /** Meses de antecedência máxima do orçamento de fornecedor em relação à divulgação do edital. Padrão 6 (art. 23, §1º, IV). */
  mesesFornecedor?: number;
  /** Data prevista de divulgação do edital (AAAA-MM-DD). Sem ela, usa a data da pesquisa (hoje). */
  dataDivulgacao?: string;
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

/** Subtrai meses de uma data AAAA-MM-DD, limitando o dia ao fim do mês de destino. */
export function subtrairMeses(data: string, meses: number): string {
  const [a, m, d] = data.split("-").map(Number) as [number, number, number];
  const total = a * 12 + (m - 1) - meses;
  const ano = Math.floor(total / 12);
  const mes = total - ano * 12 + 1;
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return `${ano}-${String(mes).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}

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

  const meses = opcoes.mesesFornecedor ?? 6;
  const divulgacao = opcoes.dataDivulgacao ?? opcoes.hoje;
  const limiteFornecedor = subtrairMeses(divulgacao, meses);
  let vencSimilar = 0;
  let vencFornecedor = 0;
  const vigentes = cotacoes.filter((c) => {
    if (c.tipo === "contratacao_similar") {
      const idade = diasEntre(c.data, opcoes.hoje);
      if (idade > validade) {
        vencSimilar++;
        excluidas.push({ cotacao: c, motivo: "vencida", detalhe: `Contratação similar com ${idade} dias até a pesquisa (limite de ${validade}).` });
        return false;
      }
    } else if (c.tipo === "fornecedor" && c.data < limiteFornecedor) {
      vencFornecedor++;
      excluidas.push({ cotacao: c, motivo: "vencida", detalhe: `Orçamento de fornecedor anterior a ${limiteFornecedor}, mais de ${meses} meses antes da divulgação do edital.` });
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
  if (vencSimilar) alertas.push(`${vencSimilar} contratação(ões) similar(es) com mais de ${validade} dias até a data da pesquisa foram desconsideradas (art. 23, §1º, II).`);
  if (vencFornecedor) alertas.push(`${vencFornecedor} orçamento(s) de fornecedor obtido(s) mais de ${meses} meses antes da divulgação do edital foram desconsiderados (art. 23, §1º, IV).${opcoes.dataDivulgacao ? "" : " Data de divulgação não informada: usada a data da pesquisa."}`);
  if (cv !== null && cv > cvMax) alertas.push(`Coeficiente de variação de ${cv.toFixed(1)}% acima de ${cvMax}%: amostra heterogênea; revisar fontes.`);
  if (n > 0 && consideradas.every((c) => c.tipo === "fornecedor"))
    alertas.push("Todas as cotações consideradas são de fornecedores: combine com fontes públicas (painel de preços, contratações similares) e justifique a escolha dos fornecedores (art. 23, §1º, IV).");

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
    criterios: `Outlier: valor > ${Math.round(acima * 100)}% acima ou > ${Math.round(abaixo * 100)}% abaixo da mediana dos demais (parametrizável). Contratação similar: até ${validade} dias antes da pesquisa (art. 23, §1º, II). Orçamento de fornecedor: até ${meses} meses antes da divulgação do edital (art. 23, §1º, IV). CV amostral.`,
    fundamento: REFERENCIA_PRECOS,
    aviso: "Requer revisão humana.",
  };
}

/** Cotação associada a um item do DFD, pelo índice do item (a partir de 0). */
export interface CotacaoItem extends Cotacao {
  item: number;
}

export interface EstimativaItem {
  indice: number;
  descricao: string;
  quantidade: number;
  unidade: string;
  /** Análise das cotações do item; `null` quando o item não tem cotação. */
  analise: AnalisePrecos | null;
  /** Quantidade × valor unitário de referência, em centavos exatos; `null` sem referência ou sem quantidade. */
  valorTotal: number | null;
}

export interface AnalisePrecosItens {
  metodo: MetodoPreco;
  itens: EstimativaItem[];
  /** Soma de quantidade × referência de todos os itens; `null` enquanto algum item não tiver valor. */
  valorTotal: number | null;
  alertas: string[];
  criterios: string;
  fundamento: string;
  aviso: string;
}

const centavos = (v: number) => Math.round(v * 100) / 100;

/**
 * Pesquisa de preços de uma demanda com vários itens: cada cotação pertence a um item do DFD, a análise
 * é feita item a item e o valor estimado da contratação é a soma de quantidade × valor de referência.
 */
export function analisarPrecosPorItem(
  itensDfd: Pick<ItemDfd, "descricao" | "quantidade" | "unidade">[],
  cotacoes: CotacaoItem[],
  opcoes: OpcoesPrecos,
): AnalisePrecosItens {
  const varios = itensDfd.length > 1;
  const alertas: string[] = [];
  const itens: EstimativaItem[] = itensDfd.map((item, indice) => {
    const doItem = cotacoes.filter((c) => c.item === indice).map(({ item: _item, ...c }) => c);
    const analise = doItem.length ? analisarPrecos(doItem, opcoes) : null;
    const rotulo = `Item ${indice + 1}`;
    if (!analise) alertas.push(`${rotulo} sem cotação registrada.`);
    else analise.alertas.forEach((a) => alertas.push(varios ? `${rotulo}: ${a}` : a));
    const referencia = analise?.estimativa ?? null;
    const valorTotal = referencia !== null && item.quantidade > 0 ? centavos(item.quantidade * referencia) : null;
    return { indice, descricao: item.descricao, quantidade: item.quantidade, unidade: item.unidade, analise, valorTotal };
  });
  const orfas = cotacoes.filter((c) => !(Number.isInteger(c.item) && c.item >= 0 && c.item < itensDfd.length)).length;
  if (orfas) alertas.push(`${orfas} cotação(ões) associada(s) a item que não existe no DFD foram desconsideradas.`);
  const base = analisarPrecos([], opcoes);
  const completo = itens.length > 0 && itens.every((i) => i.valorTotal !== null);
  return {
    metodo: base.metodo,
    itens,
    valorTotal: completo ? centavos(itens.reduce((s, i) => s + (i.valorTotal ?? 0), 0)) : null,
    alertas,
    criterios: base.criterios,
    fundamento: base.fundamento,
    aviso: base.aviso,
  };
}

const numero = (v: number) => String(v).replace(".", ",");

/** Memória de cálculo por item, usada no inciso VI do ETP e na alínea i do TR. */
export function textoPrecosPorItem(p: AnalisePrecosItens | undefined): string | undefined {
  if (!p || p.valorTotal === null) return undefined;
  const linhas = [`Método: ${p.metodo}. Valor de cada item = quantidade × valor unitário de referência.`];
  for (const i of p.itens) {
    const a = i.analise;
    if (!a || a.estimativa === null || i.valorTotal === null) continue;
    linhas.push(
      `Item ${i.indice + 1}, ${i.descricao}: ${numero(i.quantidade)} ${i.unidade} × ${brl(a.estimativa)} = ${brl(i.valorTotal)}.`,
      `  Média ${brl(a.media ?? 0)}; mediana ${brl(a.mediana ?? 0)}; menor ${brl(a.menor ?? 0)}; maior ${brl(a.maior ?? 0)}; CV ${(a.coeficienteVariacao ?? 0).toFixed(1)}%. Cotações consideradas: ${a.consideradas.length}; excluídas: ${a.excluidas.length}.`,
    );
  }
  linhas.push(`Valor total estimado da contratação: ${brl(p.valorTotal)}.`, `Critérios: ${p.criterios}`, `Referência: ${p.fundamento}`);
  p.alertas.forEach((a) => linhas.push(`Alerta: ${a}`));
  return linhas.join("\n");
}
