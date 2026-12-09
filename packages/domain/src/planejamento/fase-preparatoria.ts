import { validarDfd } from "./dfd";
import { INCISOS_OBRIGATORIOS_ETP, type InsumosEtp, gerarEtp } from "./documentos";
import type { AnalisePrecos, Cotacao, MetodoPreco, TipoFonte } from "./precos";
import { type Dfd, type Documento, type Pendencia, dataValida } from "./tipos";

// Regras da fase preparatória (Lei 14.133/2021, art. 18): o processo nasce de um item do PCA e
// percorre DFD → pesquisa de preços → ETP → TR. Tudo aqui é puro; a persistência fica na aplicação.

export const ETAPAS = ["dfd", "precos", "etp", "tr"] as const;
export type Etapa = (typeof ETAPAS)[number];
export type SituacaoEtapa = "bloqueada" | "nao_iniciada" | "em_andamento" | "desatualizada" | "concluida";
export type StatusDocumento = "rascunho" | "concluido";

export const ROTULO_ETAPA: Record<Etapa, string> = {
  dfd: "DFD",
  precos: "Pesquisa de preços",
  etp: "ETP",
  tr: "TR",
};

export const FUNDAMENTO_ETAPA: Record<Etapa, string> = {
  dfd: "Lei 14.133/2021, art. 18, caput e §1º, I",
  precos: "Lei 14.133/2021, art. 23, caput e §1º",
  etp: "Lei 14.133/2021, art. 18, caput, I, §1º e §2º",
  tr: "Lei 14.133/2021, art. 18, caput, II, e art. 6º, XXIII",
};

export const METODOS_PRECO: readonly MetodoPreco[] = ["mediana", "media", "menor"];
export const ROTULO_METODO: Record<MetodoPreco, string> = { mediana: "Mediana", media: "Média", menor: "Menor preço" };

/** Parâmetros do art. 23, §1º, na ordem dos incisos. */
export const FONTES_PRECO: readonly { tipo: TipoFonte; rotulo: string; fundamento: string }[] = [
  { tipo: "painel_precos", rotulo: "Painel de preços / banco de preços público", fundamento: "art. 23, §1º, I" },
  { tipo: "contratacao_similar", rotulo: "Contratação similar da Administração", fundamento: "art. 23, §1º, II" },
  { tipo: "midia_especializada", rotulo: "Mídia especializada, tabela de referência ou sítio eletrônico", fundamento: "art. 23, §1º, III" },
  { tipo: "fornecedor", rotulo: "Pesquisa direta com fornecedor", fundamento: "art. 23, §1º, IV" },
  { tipo: "nota_fiscal", rotulo: "Base nacional de notas fiscais eletrônicas", fundamento: "art. 23, §1º, V" },
];

export const ROTULO_EXCLUSAO: Record<AnalisePrecos["excluidas"][number]["motivo"], string> = {
  vencida: "Cotação vencida",
  outlier_acima: "Valor muito acima das demais",
  outlier_abaixo: "Valor muito abaixo das demais",
};

export interface DocumentoGerado {
  status: StatusDocumento;
  secoes: Documento["secoes"];
  pendencias: Pendencia[];
  /** Revisão do processo com que o documento foi gerado. */
  revisao: number;
}

export interface EstadoProcesso {
  dfd: Dfd | null;
  /**
   * Contador de revisão do processo: sobe a cada mudança no DFD, nas cotações, no método ou no ETP.
   * Não depende de relógio: duas gravações concorrentes nunca produzem a mesma revisão.
   */
  revisao: number;
  cotacoes: number;
  /** `estimativa` é o valor total estimado (soma de quantidade × referência); `null` se faltar algum item. */
  analise: Pick<AnalisePrecos, "estimativa" | "alertas"> | null;
  etp: DocumentoGerado | null;
  tr: DocumentoGerado | null;
}

export interface AndamentoEtapa {
  etapa: Etapa;
  situacao: SituacaoEtapa;
  /** Pendências bloqueantes: enquanto houver, a etapa não é concluída. */
  bloqueios: Pendencia[];
  /** Pontos de atenção que não impedem o avanço. */
  avisos: Pendencia[];
}

const bloqueio = (campo: string, mensagem: string, fundamento: string): Pendencia => ({ campo, mensagem, bloqueante: true, fundamento });
const aviso = (campo: string, mensagem: string, fundamento: string): Pendencia => ({ campo, mensagem, bloqueante: false, fundamento });

export const bloqueantes = (pendencias: Pendencia[]) => pendencias.filter((p) => p.bloqueante);

/** Um documento só é concluído quando não resta pendência bloqueante. */
export function statusDocumento(doc: Pick<Documento, "pendencias">): StatusDocumento {
  return bloqueantes(doc.pendencias).length ? "rascunho" : "concluido";
}

/** Incisos do art. 18, §1º que o §2º torna obrigatórios e que ainda estão sem conteúdo no ETP. */
export function incisosObrigatoriosPendentes(etp: Pick<Documento, "secoes">): string[] {
  return INCISOS_OBRIGATORIOS_ETP.filter((id) => {
    const secao = etp.secoes.find((s) => s.id === id);
    return !secao || secao.pendente;
  });
}

/**
 * Incisos não obrigatórios do art. 18, §1º que estão sem conteúdo e sem justificativa de não
 * contemplação (art. 18, §2º).
 */
export function incisosSemJustificativa(etp: Pick<Documento, "secoes">): string[] {
  return etp.secoes.filter((s) => !s.obrigatoria && s.pendente).map((s) => s.id);
}

export const FUNDAMENTO_JUSTIFICATIVA_ETP = "Lei 14.133/2021, art. 18, §2º";

/**
 * ETP da fase preparatória: aplica o art. 18, §2º por inteiro. Além dos incisos I, IV, VI, VIII e XIII,
 * cada um dos demais precisa de conteúdo ou de justificativa; sem isso a pendência é bloqueante e o
 * documento permanece em rascunho.
 */
export function gerarEtpDaFase(dfd: Dfd, insumos: Partial<InsumosEtp> = {}): Documento {
  const etp = gerarEtp(dfd, insumos);
  const faltam = new Set(incisosSemJustificativa(etp).map((id) => `ETP.${id}`));
  const titulo = (campo: string) => etp.secoes.find((s) => `ETP.${s.id}` === campo)?.titulo ?? "";
  return {
    ...etp,
    pendencias: etp.pendencias.map((p) => (faltam.has(p.campo) && !p.bloqueante
      ? {
          ...p,
          mensagem: `Inciso ${p.campo.slice(4)} ("${titulo(p.campo)}") sem conteúdo e sem justificativa: o art. 18, §2º exige justificar cada inciso não contemplado.`,
          bloqueante: true,
          fundamento: FUNDAMENTO_JUSTIFICATIVA_ETP,
        }
      : p)),
  };
}

/** ETP gerado em revisão anterior do processo: DFD, cotações ou método mudaram depois dele. */
export function etpDesatualizado(e: EstadoProcesso): boolean {
  return !!e.etp && e.etp.revisao !== e.revisao;
}

/** TR gerado em revisão anterior do processo (o ETP foi refeito ou os insumos mudaram). */
export function trDesatualizado(e: EstadoProcesso): boolean {
  return !!e.tr && (!e.etp || etpDesatualizado(e) || e.tr.revisao !== e.revisao);
}

/** O que impede gerar o ETP. Lista vazia libera a geração. */
export function impedimentosEtp(e: EstadoProcesso): Pendencia[] {
  const p: Pendencia[] = [];
  if (!e.dfd) p.push(bloqueio("DFD", "Salve o DFD antes de gerar o ETP.", FUNDAMENTO_ETAPA.dfd));
  else if (bloqueantes(validarDfd(e.dfd)).length)
    p.push(bloqueio("DFD", "Resolva as pendências bloqueantes do DFD antes de gerar o ETP.", FUNDAMENTO_ETAPA.dfd));
  if (!e.analise || e.analise.estimativa === null)
    p.push(bloqueio("precos", "Registre cotações válidas para cada item do DFD: o ETP exige a estimativa do valor da contratação.", "Lei 14.133/2021, art. 18, §1º, VI e §2º, e art. 23, caput"));
  return p;
}

/** O que impede gerar o TR. Lista vazia libera a geração. */
export function impedimentosTr(e: EstadoProcesso): Pendencia[] {
  const fundamento = "Lei 14.133/2021, art. 18, caput, I e II, e art. 6º, XXIII, b";
  if (!e.etp) return [bloqueio("ETP", "Gere o ETP antes do TR: o termo de referência parte do estudo técnico preliminar.", fundamento)];
  if (etpDesatualizado(e)) return [bloqueio("ETP", "O DFD ou a pesquisa de preços mudou depois do ETP. Gere o ETP novamente antes do TR.", fundamento)];
  if (e.etp.status !== "concluido") {
    const faltam = incisosObrigatoriosPendentes(e.etp);
    const semJustificativa = incisosSemJustificativa(e.etp);
    const detalhe = (faltam.length ? ` Incisos obrigatórios sem conteúdo: ${faltam.join(", ")}.` : "")
      + (semJustificativa.length ? ` Incisos sem conteúdo nem justificativa: ${semJustificativa.join(", ")}.` : "");
    return [bloqueio("ETP", `Conclua o ETP (sem pendência bloqueante) antes de gerar o TR.${detalhe}`, "Lei 14.133/2021, art. 18, §2º")];
  }
  return [];
}

/** O que impede vincular o processo a uma licitação. */
export function impedimentosVinculo(e: EstadoProcesso): Pendencia[] {
  const fundamento = "Lei 14.133/2021, art. 18, caput, II";
  if (!e.tr) return [bloqueio("TR", "Gere o TR antes de vincular a licitação.", fundamento)];
  if (trDesatualizado(e)) return [bloqueio("TR", "O TR está desatualizado em relação ao ETP. Gere o TR novamente.", fundamento)];
  if (e.tr.status !== "concluido") return [bloqueio("TR", "Conclua o TR (sem pendência bloqueante) antes de vincular a licitação.", fundamento)];
  return [];
}

function documento(etapa: "etp" | "tr", doc: DocumentoGerado | null, impedimentos: Pendencia[], desatualizado: boolean): AndamentoEtapa {
  if (!doc) return { etapa, situacao: impedimentos.length ? "bloqueada" : "nao_iniciada", bloqueios: impedimentos, avisos: [] };
  const avisos = doc.pendencias.filter((p) => !p.bloqueante);
  if (desatualizado) {
    const motivo = etapa === "etp"
      ? "O DFD ou a pesquisa de preços mudou depois da geração. Gere o ETP novamente."
      : "O ETP mudou depois da geração. Gere o TR novamente.";
    // Se a causa está numa etapa anterior, o impedimento dela já diz o que fazer primeiro.
    const bloqueios = impedimentos.length ? impedimentos : [bloqueio(ROTULO_ETAPA[etapa], motivo, FUNDAMENTO_ETAPA[etapa])];
    return { etapa, situacao: "desatualizada", bloqueios, avisos };
  }
  const bloqueios = bloqueantes(doc.pendencias);
  return { etapa, situacao: doc.status === "concluido" && !bloqueios.length ? "concluida" : "em_andamento", bloqueios, avisos };
}

/** Andamento das quatro etapas, na ordem em que a fase preparatória avança. */
export function andamentoProcesso(e: EstadoProcesso): AndamentoEtapa[] {
  const pendDfd = e.dfd ? validarDfd(e.dfd) : [];
  const dfd: AndamentoEtapa = {
    etapa: "dfd",
    situacao: !e.dfd ? "nao_iniciada" : bloqueantes(pendDfd).length ? "em_andamento" : "concluida",
    bloqueios: e.dfd ? bloqueantes(pendDfd) : [bloqueio("DFD", "Documento de formalização de demanda ainda não preenchido.", FUNDAMENTO_ETAPA.dfd)],
    avisos: pendDfd.filter((p) => !p.bloqueante),
  };

  const temEstimativa = !!e.analise && e.analise.estimativa !== null;
  const precos: AndamentoEtapa = {
    etapa: "precos",
    situacao: e.cotacoes === 0 ? "nao_iniciada" : temEstimativa ? "concluida" : "em_andamento",
    bloqueios: temEstimativa ? [] : [bloqueio("precos", e.cotacoes === 0
      ? "Nenhuma cotação registrada."
      : "Falta valor de referência válido para algum item do DFD; amplie a pesquisa.", FUNDAMENTO_ETAPA.precos)],
    avisos: (e.analise?.alertas ?? []).map((a) => aviso("precos", a, FUNDAMENTO_ETAPA.precos)),
  };

  return [
    dfd,
    precos,
    documento("etp", e.etp, impedimentosEtp(e), etpDesatualizado(e)),
    documento("tr", e.tr, impedimentosTr(e), trDesatualizado(e)),
  ];
}

/** Etapas cujo conteúdo instruiu a licitação: ficam travadas enquanto o processo estiver vinculado. */
export const MENSAGEM_PROCESSO_VINCULADO =
  "O processo está vinculado a uma licitação: DFD, cotações, ETP e TR não podem ser alterados. Desvincule a licitação antes de editar.";

/** Depois do vínculo, a instrução do processo fica congelada até a licitação ser desvinculada. */
export function edicaoBloqueadaPorVinculo(licitacaoId: string | null | undefined): string | null {
  return licitacaoId ? MENSAGEM_PROCESSO_VINCULADO : null;
}

/**
 * Regras do vínculo: um processo só aponta para uma licitação por vez, e a mesma licitação não pode
 * instruir dois processos. Devolve a mensagem da recusa ou `null` se o vínculo pode ser gravado.
 */
export function recusaDoVinculo(v: { licitacaoAtual: string | null; licitacaoAlvo: string; processoQueJaUsa: string | null; processo: string }): string | null {
  if (v.processoQueJaUsa && v.processoQueJaUsa !== v.processo) return "Esta licitação já está vinculada a outro processo da fase preparatória.";
  if (v.licitacaoAtual && v.licitacaoAtual !== v.licitacaoAlvo) return "O processo já está vinculado a outra licitação. Desvincule antes de escolher outra.";
  return null;
}

/** Índice do item do DFD a que a cotação se refere. Sem DFD salvo, só existe o item do PCA (índice 0). */
export function validarItemCotacao(indice: number, itensDfd: number): string | null {
  const total = Math.max(1, itensDfd);
  if (!Number.isInteger(indice) || indice < 0 || indice >= total) return "Item do DFD inválido para a cotação.";
  return null;
}

/** Itens com cotação registrada que deixariam de existir se o DFD passasse a ter `itensDfd` itens. */
export function cotacoesSemItem(indicesDasCotacoes: number[], itensDfd: number): number[] {
  const total = Math.max(1, itensDfd);
  return [...new Set(indicesDasCotacoes.filter((i) => i >= total))].sort((a, b) => a - b);
}

export interface EntradaCotacao {
  fonte: string;
  tipo: string;
  valor: number;
  data: string;
}

/** Valida uma cotação informada. Devolve a cotação pronta ou a mensagem do primeiro erro. */
export function validarCotacao(entrada: EntradaCotacao, hoje: string): { cotacao: Cotacao } | { erro: string } {
  const fonte = entrada.fonte.trim();
  if (!fonte) return { erro: "Informe a fonte da cotação." };
  const tipo = FONTES_PRECO.find((f) => f.tipo === entrada.tipo)?.tipo;
  if (!tipo) return { erro: "Tipo de fonte inválido." };
  if (!Number.isFinite(entrada.valor) || entrada.valor <= 0) return { erro: "O valor da cotação deve ser maior que zero." };
  if (!dataValida(entrada.data)) return { erro: "Data da cotação inválida (use AAAA-MM-DD)." };
  if (entrada.data > hoje) return { erro: "A data da cotação não pode ser futura." };
  return { cotacao: { fonte, tipo, valor: entrada.valor, data: entrada.data } };
}

function seisMesesAntes(hoje: string): string {
  const [ano = 0, mes = 1, dia = 1] = hoje.split("-").map(Number);
  const alvo = new Date(Date.UTC(ano, mes - 1 - 6, 1));
  const ultimoDia = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(dia, ultimoDia));
  return alvo.toISOString().slice(0, 10);
}

/**
 * Orçamentos de fornecedor com mais de 6 meses: o art. 23, §1º, IV conta o prazo até a divulgação
 * do edital, que ainda não ocorreu. Por isso é aviso, não exclusão: o órgão decide se renova.
 */
export function avisosPrazoFornecedor(cotacoes: Cotacao[], hoje: string): string[] {
  const limite = seisMesesAntes(hoje);
  const antigas = cotacoes.filter((c) => c.tipo === "fornecedor" && c.data < limite).length;
  return antigas
    ? [`${antigas} orçamento(s) de fornecedor com mais de 6 meses: o art. 23, §1º, IV admite no máximo 6 meses de antecedência da data de divulgação do edital. Renove antes de publicar.`]
    : [];
}
