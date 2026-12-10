// Ponte com a suíte de engenharia: lê a planilha orçamentária de uma obra (CSV) e calcula a curva ABC.
// Funções puras, sem dependência: o parse do CSV é feito à mão.

export interface ItemPlanilha {
  codigo?: string;
  descricao: string;
  unidade: string;
  quantidade: number;
  valorUnitario: number;
}
export interface ErroLinha { linha: number; campo: string; mensagem: string }
export interface LeituraPlanilha { itens: ItemPlanilha[]; erros: ErroLinha[] }

export const LIMITES_PLANILHA = { linhas: 100, descricao: 200, unidade: 10, quantidade: 1e9, valorUnitario: 1e12 } as const;

/**
 * Converte número escrito no formato brasileiro (1.234,56) ou internacional (1234.56 / 1,234.56).
 * Com vírgula e ponto, o último separador é o decimal. Só com vírgula, ela é o decimal.
 * Só com ponto: "1.234" (grupos de 3) é milhar; "12.5" é decimal. Devolve NaN se não for número.
 */
export function lerNumero(texto: string): number {
  let s = texto.trim().replace(/^R\$\s*/i, "").replace(/\s/g, "");
  if (!s || !/^-?[\d.,]+$/.test(s)) return NaN;
  const ultimaVirgula = s.lastIndexOf(","), ultimoPonto = s.lastIndexOf(".");
  if (ultimaVirgula >= 0 && ultimoPonto >= 0) {
    s = ultimaVirgula > ultimoPonto ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (ultimaVirgula >= 0) {
    if ((s.match(/,/g) ?? []).length > 1) return NaN;
    s = s.replace(",", ".");
  } else if (ultimoPonto >= 0 && /^-?\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, "");
  }
  if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
  return Number(s);
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");
const COLUNAS: Record<keyof ItemPlanilha, string[]> = {
  codigo: ["codigo", "cod", "item", "referencia", "ref"],
  descricao: ["descricao", "descricaodoservico", "servico", "discriminacao", "especificacao"],
  unidade: ["unidade", "und", "un", "unid"],
  quantidade: ["quantidade", "qtd", "qtde", "quant"],
  valorUnitario: ["precounitario", "valorunitario", "unitario", "precounit", "vlrunitario", "pu", "custounitario"],
};

function separador(cabecalho: string): string {
  const conta = (c: string) => cabecalho.split(c).length - 1;
  return ["\t", ";", ","].sort((a, b) => conta(b) - conta(a))[0]!;
}

/** Divide uma linha respeitando aspas duplas ("a;b" vira um campo; "" vira aspas). */
function campos(linha: string, sep: string): string[] {
  const out: string[] = [];
  let atual = "", aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i]!;
    if (aspas) {
      if (c === '"' && linha[i + 1] === '"') { atual += '"'; i++; }
      else if (c === '"') aspas = false;
      else atual += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) { out.push(atual); atual = ""; }
    else atual += c;
  }
  out.push(atual);
  return out.map((x) => x.trim());
}

/** Lê o CSV da planilha. Nunca lança: o que não presta vira erro por linha e o resto é aproveitado. */
export function lerPlanilhaCsv(texto: string): LeituraPlanilha {
  const linhas = texto.replace(/^﻿/, "").split(/\r\n|\r|\n/);
  const inicio = linhas.findIndex((l) => l.trim() !== "");
  if (inicio < 0) return { itens: [], erros: [{ linha: 0, campo: "arquivo", mensagem: "Planilha vazia." }] };
  const sep = separador(linhas[inicio]!);
  const cab = campos(linhas[inicio]!, sep).map(semAcento);
  const indice = {} as Record<keyof ItemPlanilha, number>;
  for (const [k, nomes] of Object.entries(COLUNAS) as [keyof ItemPlanilha, string[]][]) indice[k] = cab.findIndex((c) => nomes.includes(c));
  const faltam = (["descricao", "unidade", "quantidade", "valorUnitario"] as const).filter((k) => indice[k] < 0);
  if (faltam.length) {
    return { itens: [], erros: [{ linha: inicio + 1, campo: "cabeçalho", mensagem: `Cabeçalho sem a(s) coluna(s): ${faltam.map((k) => ({ descricao: "descrição", unidade: "unidade", quantidade: "quantidade", valorUnitario: "preço unitário" })[k]).join(", ")}.` }] };
  }

  const itens: ItemPlanilha[] = [];
  const erros: ErroLinha[] = [];
  for (let n = inicio + 1; n < linhas.length; n++) {
    const bruta = linhas[n]!;
    if (!bruta.trim() || campos(bruta, sep).every((c) => !c)) continue;
    const linha = n + 1;
    if (itens.length >= LIMITES_PLANILHA.linhas) {
      erros.push({ linha, campo: "arquivo", mensagem: `Limite de ${LIMITES_PLANILHA.linhas} itens por contrato; as linhas seguintes foram ignoradas.` });
      break;
    }
    const c = campos(bruta, sep);
    const pega = (k: keyof ItemPlanilha) => (indice[k] >= 0 ? c[indice[k]] ?? "" : "");
    const descricao = pega("descricao"), unidade = pega("unidade");
    const quantidade = lerNumero(pega("quantidade")), valorUnitario = lerNumero(pega("valorUnitario"));
    const antes = erros.length;
    if (!descricao) erros.push({ linha, campo: "descrição", mensagem: "Descrição vazia." });
    else if (descricao.length > LIMITES_PLANILHA.descricao) erros.push({ linha, campo: "descrição", mensagem: `Descrição com mais de ${LIMITES_PLANILHA.descricao} caracteres.` });
    if (!unidade) erros.push({ linha, campo: "unidade", mensagem: "Unidade vazia." });
    else if (unidade.length > LIMITES_PLANILHA.unidade) erros.push({ linha, campo: "unidade", mensagem: `Unidade com mais de ${LIMITES_PLANILHA.unidade} caracteres.` });
    if (!Number.isFinite(quantidade) || quantidade <= 0 || quantidade > LIMITES_PLANILHA.quantidade) erros.push({ linha, campo: "quantidade", mensagem: `Quantidade inválida: "${pega("quantidade")}".` });
    if (!Number.isFinite(valorUnitario) || valorUnitario < 0 || valorUnitario > LIMITES_PLANILHA.valorUnitario) erros.push({ linha, campo: "preço unitário", mensagem: `Preço unitário inválido: "${pega("valorUnitario")}".` });
    if (erros.length > antes) continue;
    const codigo = pega("codigo");
    itens.push({ ...(codigo ? { codigo } : {}), descricao, unidade, quantidade, valorUnitario });
  }
  if (!itens.length && !erros.length) erros.push({ linha: inicio + 1, campo: "arquivo", mensagem: "Nenhum item abaixo do cabeçalho." });
  return { itens, erros };
}

export type ClasseAbc = "A" | "B" | "C";
export interface LinhaAbc { indice: number; descricao: string; valorTotal: number; participacao: number; acumulado: number; classe: ClasseAbc }
export interface CurvaAbc { linhas: LinhaAbc[]; total: number; contagem: Record<ClasseAbc, number>; valorPorClasse: Record<ClasseAbc, number> }

/**
 * Curva ABC: ordena por valor total e classifica pelo acumulado ANTES do item. O item que cruza
 * a fronteira fica na classe de cima (A até 80%, B até 95%, C o resto), critério usual em orçamento de obra:
 * o item que leva o acumulado de 70% a 85% ainda é A, porque é ele que forma os 80%.
 * Participação e acumulado em percentual (0 a 100).
 */
export function curvaAbc(itens: Array<{ descricao: string; quantidade: number; valorUnitario: number }>): CurvaAbc {
  const base = itens.map((i, indice) => ({ indice, descricao: i.descricao, valorTotal: Math.round(i.quantidade * i.valorUnitario * 100) / 100 }));
  const total = Math.round(base.reduce((s, i) => s + i.valorTotal, 0) * 100) / 100;
  const ordenado = [...base].sort((a, b) => b.valorTotal - a.valorTotal || a.indice - b.indice);
  let acumuladoAntes = 0;
  const linhas: LinhaAbc[] = ordenado.map((i) => {
    const participacao = total > 0 ? (i.valorTotal / total) * 100 : 0;
    const classe: ClasseAbc = acumuladoAntes < 80 ? "A" : acumuladoAntes < 95 ? "B" : "C";
    acumuladoAntes += participacao;
    return { ...i, participacao, acumulado: Math.min(acumuladoAntes, 100), classe };
  });
  const contagem = { A: 0, B: 0, C: 0 }, valorPorClasse = { A: 0, B: 0, C: 0 };
  for (const l of linhas) { contagem[l.classe]++; valorPorClasse[l.classe] = Math.round((valorPorClasse[l.classe] + l.valorTotal) * 100) / 100; }
  return { linhas, total, contagem, valorPorClasse };
}

export function classeAbcPorDescricao(curva: CurvaAbc, descricao: string): ClasseAbc | undefined {
  const correspondencias = curva.linhas.filter((linha) => linha.descricao === descricao);
  return correspondencias.length === 1 ? correspondencias[0]?.classe : undefined;
}

/** Percentual dos subtotais medidos por classe, antes das glosas. Requer correspondência de todas as linhas. */
export function participacaoPorClasse(
  itensMedidos: ReadonlyArray<{ descricao: string; subtotal: number }>,
  curva: CurvaAbc,
): Record<ClasseAbc, number> | null {
  const valores = { A: 0, B: 0, C: 0 };
  for (const item of itensMedidos) {
    const classe = classeAbcPorDescricao(curva, item.descricao);
    if (!classe || !Number.isFinite(item.subtotal) || item.subtotal < 0) return null;
    valores[classe] += item.subtotal;
  }
  const total = valores.A + valores.B + valores.C;
  if (!Number.isFinite(total) || total <= 0) return null;
  return { A: (valores.A / total) * 100, B: (valores.B / total) * 100, C: (valores.C / total) * 100 };
}

export const CSV_MODELO = [
  "código;descrição;unidade;quantidade;preço unitário",
  "EX-001;Escavação manual de vala (exemplo);m³;120;58,40",
  "EX-002;Concreto estrutural fck 25 MPa (exemplo);m³;45,5;812,90",
  "EX-003;Alvenaria de vedação em bloco cerâmico (exemplo);m²;860;96,75",
].join("\r\n");
