export type Prioridade = "alta" | "media" | "baixa";

export interface ItemPca {
  id: string;
  descricao: string;
  catalogo?: string;
  quantidade: number;
  unidade: string;
  valorEstimado: number;
  unidadeRequisitante: string;
  dataPrevista: string;
  prioridade: Prioridade;
  processoIniciado?: boolean;
  dataInicioProcesso?: string;
}

export interface ItemDfd {
  descricao: string;
  quantidade: number;
  unidade: string;
  valorUnitarioEstimado?: number;
}

export interface Dfd {
  id: string;
  itemPcaId?: string;
  unidadeRequisitante: string;
  responsavel: string;
  descricaoNecessidade: string;
  justificativa: string;
  itens: ItemDfd[];
  dataPrevista: string;
  prioridade: Prioridade;
  vinculadoPca: boolean;
}

export interface Pendencia {
  campo: string;
  mensagem: string;
  bloqueante: boolean;
  fundamento?: string;
}

export interface SecaoDocumento {
  id: string;
  titulo: string;
  texto: string;
  obrigatoria: boolean;
  pendente: boolean;
  /** Inciso não contemplado, com a justificativa do art. 18, §2º no texto. */
  justificada?: boolean;
}

export interface Documento {
  titulo: string;
  secoes: SecaoDocumento[];
  pendencias: Pendencia[];
  aviso: string;
  assinaturas?: readonly string[];
}

export interface RedatorIA {
  redigir(secao: string, contexto: Record<string, unknown>): Promise<string>;
}

export const AVISO_REVISAO = "Requer revisão humana. Minuta gerada por template; não substitui parecer jurídico nem a conferência do regulamento municipal.";

export const PREENCHER = (o: string): string => `[PREENCHER: ${o}]`;

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function dataValida(s: string): boolean {
  if (!ISO.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s;
}

export function diasEntre(de: string, ate: string): number {
  return Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86400000);
}

export function brl(v: number): string {
  const [i = "0", d = "00"] = Math.abs(v).toFixed(2).split(".");
  return `${v < 0 ? "-" : ""}R$ ${i.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${d}`;
}
