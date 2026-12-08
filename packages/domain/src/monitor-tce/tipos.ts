export type Tribunal = "TCE-MS" | "TCE-SC" | "TCU" | "CGU" | "OUTRO";
export type TipoItem = "determinacao" | "recomendacao" | "ciencia";
export type StatusDeterminacao = "pendente" | "em_andamento" | "cumprida" | "nao_aplicavel";
export type Faixa = "vencida" | "critica" | "atencao" | "ok" | "sem_prazo" | "concluida";

export interface Determinacao {
  id: string;
  tribunal: Tribunal;
  processo: string;
  deliberacao: string;
  item?: string;
  dataCiencia: string;
  prazoDias: number | null;
  prazoEmDiasUteis?: boolean;
  tipo: TipoItem;
  texto: string;
  responsavel?: string;
  status: StatusDeterminacao;
  evidencias: string[];
  dataCumprimento?: string;
}

export interface BaseDeliberacao {
  tribunal: Tribunal;
  processo: string;
  deliberacao: string;
  dataCiencia: string;
}

export interface Situacao {
  vencimento: string | null;
  diasRestantes: number | null;
  faixa: Faixa;
}

export const NOTA_REVISAO =
  "Apoio à decisão: requer revisão humana. Contagem de prazo estimada a partir da data de ciência informada; confirme no processo e na norma do tribunal.";
