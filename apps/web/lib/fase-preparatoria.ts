import type { documentosPreparatorios, processosPreparatorios } from "@contratacao/db/schema";
import { planejamento } from "@contratacao/domain";

// Leitura da entrada e montagem do estado da fase preparatória. Sem dependência de sessão ou banco:
// as rotas validam tamanho e tipo dos campos e entregam texto puro a estas funções.

type Processo = typeof processosPreparatorios.$inferSelect;
type DocumentoSalvo = typeof documentosPreparatorios.$inferSelect;

export const MAX_ITENS_DFD = 30;
export const MAX_COTACOES = 60;

// `inciso` é o inciso do art. 18, §1º que o campo preenche. Os não obrigatórios aceitam, no lugar do
// texto, a justificativa de não contemplação exigida pelo art. 18, §2º.
export const CAMPOS_ETP = [
  { nome: "requisitos", inciso: "III", rotulo: "Requisitos da contratação" },
  { nome: "estimativaQuantidades", inciso: "IV", rotulo: "Estimativas das quantidades", dica: "Se vazio, usa os itens e as quantidades do DFD.", semJustificativa: true },
  { nome: "levantamentoMercado", inciso: "V", rotulo: "Levantamento de mercado" },
  { nome: "solucao", inciso: "VII", rotulo: "Descrição da solução como um todo" },
  { nome: "parcelamento", inciso: "VIII", rotulo: "Justificativas para o parcelamento ou não da solução", obrigatorio: true },
  { nome: "resultados", inciso: "IX", rotulo: "Resultados pretendidos" },
  { nome: "providencias", inciso: "X", rotulo: "Providências prévias da Administração" },
  { nome: "contratacoesCorrelatas", inciso: "XI", rotulo: "Contratações correlatas e/ou interdependentes" },
  { nome: "impactosAmbientais", inciso: "XII", rotulo: "Impactos ambientais e medidas de tratamento" },
  { nome: "viabilidade", inciso: "XIII", rotulo: "Posicionamento conclusivo sobre a adequação da contratação", obrigatorio: true },
] as const;

/** Incisos do ETP que admitem justificativa de não contemplação (art. 18, §2º). */
export const INCISOS_JUSTIFICAVEIS: readonly string[] = CAMPOS_ETP
  .filter((c) => !("obrigatorio" in c) && !("semJustificativa" in c)).map((c) => c.inciso);

/** Nome do campo de formulário (e da chave gravada em `insumos`) com a justificativa do inciso. */
export const campoJustificativa = (inciso: string) => `justificativa_${inciso}`;

/** Separa, dos insumos gravados, as justificativas por inciso que o motor do ETP recebe. */
export function justificativasDosInsumos(insumos: Record<string, string>): Record<string, string> {
  return Object.fromEntries(INCISOS_JUSTIFICAVEIS.flatMap((inciso) => {
    const texto = insumos[campoJustificativa(inciso)];
    return texto ? [[inciso, texto] as const] : [];
  }));
}

export const CAMPOS_TR = [
  { nome: "objeto", rotulo: "Definição do objeto", dica: "Se vazio, usa as quantidades do ETP." },
  { nome: "prazoVigencia", rotulo: "Prazo do contrato", obrigatorio: true, curto: true },
  { nome: "prorrogacao", rotulo: "Possibilidade de prorrogação", obrigatorio: true, curto: true },
  { nome: "solucao", rotulo: "Descrição da solução como um todo", dica: "Se vazio, usa a seção do ETP." },
  { nome: "requisitos", rotulo: "Requisitos da contratação", dica: "Se vazio, usa a seção do ETP." },
  { nome: "modeloExecucao", rotulo: "Modelo de execução do objeto", obrigatorio: true },
  { nome: "modeloGestao", rotulo: "Modelo de gestão do contrato", obrigatorio: true },
  { nome: "medicaoPagamento", rotulo: "Critérios de medição e de pagamento", obrigatorio: true },
  { nome: "selecaoFornecedor", rotulo: "Forma e critérios de seleção do fornecedor", obrigatorio: true },
  { nome: "adequacaoOrcamentaria", rotulo: "Adequação orçamentária", obrigatorio: true },
] as const;

export type CampoDocumento = {
  nome: string; rotulo: string; dica?: string; obrigatorio?: boolean; curto?: boolean; inciso?: string; semJustificativa?: boolean;
};

/** Número decimal não negativo em notação brasileira ou com ponto ("1.234,56", "1234.56"). */
export function numeroDecimal(texto: string, casas: number): number | null {
  const limpo = texto.trim();
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  if (!new RegExp(`^\\d{1,11}${casas ? `(?:\\.\\d{1,${casas}})?` : ""}$`).test(normal)) return null;
  return Number(normal);
}

export interface LinhaItemDfd {
  descricao: string;
  quantidade: string;
  unidade: string;
  valor: string;
}

/** Converte as linhas do formulário em itens do DFD. Linhas totalmente vazias são ignoradas. */
export function montarItensDfd(linhas: LinhaItemDfd[]): { itens: planejamento.ItemDfd[] } | { erro: string } {
  const itens: planejamento.ItemDfd[] = [];
  for (const [i, linha] of linhas.entries()) {
    const descricao = linha.descricao.trim();
    const unidade = linha.unidade.trim();
    if (!descricao && !unidade && !linha.quantidade.trim() && !linha.valor.trim()) continue;
    const n = i + 1;
    // Quantidade vazia vira 0 e é apontada por validarDfd; aqui só se recusa o que não é número.
    const quantidade = linha.quantidade.trim() ? numeroDecimal(linha.quantidade, 4) : 0;
    if (quantidade === null) return { erro: `Quantidade inválida no item ${n}.` };
    const item: planejamento.ItemDfd = { descricao, quantidade, unidade };
    if (linha.valor.trim()) {
      const valor = numeroDecimal(linha.valor, 2);
      if (valor === null) return { erro: `Valor unitário inválido no item ${n}.` };
      item.valorUnitarioEstimado = valor;
    }
    itens.push(item);
  }
  if (itens.length > MAX_ITENS_DFD) return { erro: `O DFD aceita até ${MAX_ITENS_DFD} itens.` };
  return { itens };
}

/** Mantém só os insumos preenchidos: campo vazio deixa o motor usar o conteúdo herdado ou apontar a pendência. */
export function insumosPreenchidos(campos: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, v.trim()] as const).filter(([, v]) => v));
}

/** O DFD nasce do item do PCA: o vínculo com o plano é do próprio processo, não uma escolha do formulário. */
export function dfdDoProcesso(processo: Pick<Processo, "id" | "itemPlanoId" | "dfd">): planejamento.Dfd | null {
  return processo.dfd ? { ...processo.dfd, id: processo.id, itemPcaId: processo.itemPlanoId, vinculadoPca: true } : null;
}

export function documentoSalvo(doc: DocumentoSalvo): planejamento.Documento {
  return { titulo: doc.titulo, secoes: doc.secoes, pendencias: doc.pendencias, aviso: doc.aviso };
}

export function trConcluidoParaEdital(tr: DocumentoSalvo | null | undefined, revisao: number): tr is DocumentoSalvo {
  return tr?.status === "concluido" && tr.revisaoProcesso === revisao && !tr.pendencias.some((p) => p.bloqueante);
}

const gerado = (doc: DocumentoSalvo | undefined): planejamento.DocumentoGerado | null =>
  doc ? { status: doc.status, secoes: doc.secoes, pendencias: doc.pendencias, revisao: doc.revisaoProcesso } : null;

/** Análise por item gravada no processo. Registro em formato anterior (sem itens) conta como ausente. */
export function analiseDoProcesso(processo: Pick<Processo, "analisePrecos">): planejamento.AnalisePrecosItens | null {
  const analise = processo.analisePrecos;
  return analise && Array.isArray(analise.itens) ? analise : null;
}

/** Itens que recebem cotação: os do DFD salvo ou, antes dele, o próprio objeto do item do PCA. */
export function itensParaCotacao(processo: Pick<Processo, "dfd" | "objeto">): Pick<planejamento.ItemDfd, "descricao" | "quantidade" | "unidade">[] {
  return processo.dfd?.itens.length ? processo.dfd.itens : [{ descricao: processo.objeto, quantidade: 0, unidade: "" }];
}

export function estadoDoProcesso(
  processo: Pick<Processo, "id" | "itemPlanoId" | "dfd" | "revisao" | "analisePrecos">,
  cotacoes: number,
  documentos: DocumentoSalvo[],
): planejamento.EstadoProcesso {
  return {
    dfd: dfdDoProcesso(processo),
    revisao: processo.revisao,
    cotacoes,
    analise: ((a) => a && { estimativa: a.valorTotal, alertas: a.alertas })(analiseDoProcesso(processo)),
    etp: gerado(documentos.find((d) => d.tipo === "etp")),
    tr: gerado(documentos.find((d) => d.tipo === "tr")),
  };
}

/** Referência gravada com a análise: só o que a Lei 14.133/2021 diz sobre os parâmetros de preço. */
export const FUNDAMENTO_PRECOS = `${planejamento.FUNDAMENTO_ETAPA.precos}; conferir regulamento municipal.`;

/** Nome de arquivo seguro para o cabeçalho Content-Disposition: só ASCII, sem aspas nem barras. */
export function nomeArquivoMarkdown(tipo: "etp" | "tr" | "edital", objeto: string): string {
  const base = objeto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
  return `${tipo}-${base || "processo"}.md`;
}
