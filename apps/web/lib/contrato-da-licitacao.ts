import type { documentosPreparatorios, processosPreparatorios } from "@contratacao/db/schema";
import { planejamento } from "@contratacao/domain";
import { estadoDoProcesso } from "./fase-preparatoria";

// Regras do elo licitação → contrato. Sem sessão nem banco: a página e a rota carregam os registros e
// entregam a estas funções. Nada aqui decide o conteúdo do contrato: só propõe o que já está registrado
// na licitação e no termo de referência, para o usuário conferir e completar.

type Processo = typeof processosPreparatorios.$inferSelect;
type DocumentoSalvo = typeof documentosPreparatorios.$inferSelect;

/** Situações da licitação em que o contrato pode ser gerado: só depois da homologação. */
export const SITUACOES_QUE_GERAM_CONTRATO: readonly string[] = ["homologada"];

/** Quem gera o contrato a partir da licitação: os mesmos papéis que cadastram e alteram licitações. */
export const PODE_GERAR_CONTRATO: readonly string[] = ["administrador", "controlador"];

export const LICITACAO_JA_TEM_CONTRATO = "Esta licitação já gerou um contrato.";

/** Motivo da recusa em gerar o contrato da licitação, ou `null` quando a geração é permitida. */
export function recusaDaGeracao(v: { situacao: string; contratoExistente: string | null }): string | null {
  if (v.contratoExistente) return LICITACAO_JA_TEM_CONTRATO;
  if (!SITUACOES_QUE_GERAM_CONTRATO.includes(v.situacao)) return "O contrato só pode ser gerado depois que a licitação estiver homologada.";
  return null;
}

export interface LanceRegistrado {
  id: string;
  fornecedorNome: string;
  fornecedorCnpj: string;
  valor: string | number;
  situacao: string;
}

/**
 * Vencedor registrado na licitação: o lance marcado como vencedor. Não se escolhe vencedor pelo valor,
 * porque isso depende do critério de julgamento e da habilitação. Sem lance vencedor, ou com mais de um
 * (o cadastro não tem item nem lote para separá-los), fornecedor e valor ficam para o usuário informar.
 */
export function lanceVencedor<L extends LanceRegistrado>(lances: L[]): { vencedor: L | null; aviso: string | null } {
  const vencedores = lances.filter((l) => l.situacao === "vencedor");
  if (vencedores.length === 1) return { vencedor: vencedores[0]!, aviso: null };
  if (vencedores.length > 1) {
    return { vencedor: null, aviso: "Há mais de um lance marcado como vencedor nesta licitação. Informe o fornecedor e o valor do contrato." };
  }
  return {
    vencedor: null,
    aviso: lances.length
      ? "Nenhum lance está marcado como vencedor. Informe o fornecedor e o valor do contrato."
      : "A licitação não tem lance ou proposta registrados. Informe o fornecedor e o valor do contrato.",
  };
}

/**
 * TR que pode instruir o contrato: concluído e atual em relação ao processo (a mesma exigência do
 * vínculo com a licitação). Rascunho ou TR desatualizado não geram vigência nem obrigações.
 */
export function trConcluido(processo: Pick<Processo, "id" | "itemPlanoId" | "dfd" | "revisao" | "analisePrecos">, documentos: DocumentoSalvo[]): DocumentoSalvo | null {
  const tr = documentos.find((d) => d.tipo === "tr");
  if (!tr) return null;
  return planejamento.impedimentosVinculo(estadoDoProcesso(processo, 0, documentos)).length ? null : tr;
}

export const MAX_DESCRICAO_OBRIGACAO = 600;

export interface ObrigacaoInicial {
  alinea: "f" | "g";
  tipo: "relatorio" | "pagamento";
  descricao: string;
}

// Alíneas do termo de referência (Lei 14.133/2021, art. 6º, XXIII) que viram obrigação inicial do contrato.
// O tipo é o mais próximo entre os que o cadastro de obrigações oferece; o usuário pode ajustar depois.
const ALINEAS_QUE_VIRAM_OBRIGACAO = [
  { alinea: "f", tipo: "relatorio", rotulo: "Modelo de gestão do contrato" },
  { alinea: "g", tipo: "pagamento", rotulo: "Critérios de medição e de pagamento" },
] as const;

/** Obrigações iniciais a partir das alíneas f e g do TR. Alínea pendente ou vazia não gera obrigação. */
export function obrigacoesDoTr(secoes: Pick<DocumentoSalvo["secoes"][number], "id" | "texto" | "pendente">[]): ObrigacaoInicial[] {
  return ALINEAS_QUE_VIRAM_OBRIGACAO.flatMap(({ alinea, tipo, rotulo }) => {
    const secao = secoes.find((s) => s.id === alinea);
    const texto = secao && !secao.pendente ? secao.texto.replace(/\s+/g, " ").trim() : "";
    if (!texto) return [];
    const inteira = `${rotulo} (TR, alínea ${alinea}): ${texto}`;
    const descricao = inteira.length > MAX_DESCRICAO_OBRIGACAO ? `${inteira.slice(0, MAX_DESCRICAO_OBRIGACAO - 1).trimEnd()}…` : inteira;
    return [{ alinea, tipo, descricao }];
  });
}

export interface RascunhoContrato {
  licitacaoId: string;
  licitacaoNumero: string;
  processoId: string | null;
  objeto: string;
  fornecedorNome: string;
  fornecedorCnpj: string;
  /** Valor do lance vencedor no formato do formulário ("1234,56"); vazio quando não há vencedor registrado. */
  valorGlobal: string;
  lanceVencedorId: string | null;
  /** Texto do TR, como foi escrito: prazo do contrato e possibilidade de prorrogação. */
  prazoVigencia: string | null;
  prorrogacao: string | null;
  obrigacoes: ObrigacaoInicial[];
  avisos: string[];
}

/** Contrato proposto a partir da licitação e, quando houver processo vinculado com TR concluído, do TR. */
export function rascunhoDoContrato(v: {
  licitacao: { id: string; numero: string; objeto: string };
  lances: LanceRegistrado[];
  processoId: string | null;
  tr: Pick<DocumentoSalvo, "secoes" | "insumos"> | null;
}): RascunhoContrato {
  const { vencedor, aviso } = lanceVencedor(v.lances);
  const avisos = aviso ? [aviso] : [];
  if (!v.processoId) avisos.push("Nenhum processo da fase preparatória está vinculado a esta licitação: vigência e obrigações não foram propostas.");
  else if (!v.tr) avisos.push("O processo vinculado não tem termo de referência concluído: vigência e obrigações não foram propostas.");
  return {
    licitacaoId: v.licitacao.id,
    licitacaoNumero: v.licitacao.numero,
    processoId: v.processoId,
    objeto: v.licitacao.objeto,
    fornecedorNome: vencedor?.fornecedorNome ?? "",
    fornecedorCnpj: vencedor?.fornecedorCnpj ?? "",
    valorGlobal: vencedor ? Number(vencedor.valor).toFixed(2).replace(".", ",") : "",
    lanceVencedorId: vencedor?.id ?? null,
    prazoVigencia: v.tr?.insumos.prazoVigencia?.trim() || null,
    prorrogacao: v.tr?.insumos.prorrogacao?.trim() || null,
    obrigacoes: v.tr ? obrigacoesDoTr(v.tr.secoes) : [],
    avisos,
  };
}

/** O que o contrato gravado mudou em relação ao lance vencedor: vai para a trilha de auditoria. */
export function divergenciasDoVencedor(
  vencedor: Pick<LanceRegistrado, "fornecedorCnpj" | "valor"> | null,
  contrato: { fornecedorCnpj: string; valorGlobal: number },
): { fornecedor: boolean; valor: boolean } | null {
  if (!vencedor) return null;
  const digitos = (t: string) => t.replace(/\D/g, "");
  return {
    fornecedor: digitos(vencedor.fornecedorCnpj) !== digitos(contrato.fornecedorCnpj),
    valor: Number(vencedor.valor).toFixed(2) !== contrato.valorGlobal.toFixed(2),
  };
}
