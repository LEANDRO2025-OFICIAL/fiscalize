export type Modalidade = "licitacao" | "contratacao_direta" | "outro";

export type CampoErp =
  | "numeroContrato"
  | "ano"
  | "cnpjFornecedor"
  | "fornecedor"
  | "objeto"
  | "valor"
  | "dataAssinatura"
  | "modalidade";

export interface RegistroErp {
  numeroContrato: string;
  ano: number;
  cnpjFornecedor: string;
  fornecedor?: string;
  objeto: string;
  valor: number;
  dataAssinatura: string;
  modalidade: Modalidade;
}

export interface RegistroPncp {
  numeroControlePNCP: string;
  numeroContratoEmpenho: string;
  anoContrato: number;
  niFornecedor: string;
  nomeRazaoSocialFornecedor?: string;
  objetoContrato: string;
  valorGlobal: number;
  dataAssinatura: string;
  dataPublicacaoPncp: string | null;
}

export type Severidade = "baixa" | "media" | "alta";
export type CampoDivergente = "numero" | "ano" | "cnpj" | "fornecedor" | "objeto" | "valor" | "dataAssinatura";
export type TipoCasamento = "exato" | "casado_por_aproximacao";

export interface Divergencia {
  campo: CampoDivergente;
  erp: string;
  pncp: string;
  severidade: Severidade;
  mensagem: string;
}

export interface Casado {
  erp: RegistroErp;
  pncp: RegistroPncp;
  tipoCasamento: TipoCasamento;
  divergencias: Divergencia[];
  prazoLimite: string;
  diasUteisAtraso: number;
}

export interface SoNoErp {
  erp: RegistroErp;
  prazoLimite: string;
  situacao: "no_prazo" | "publicacao_atrasada";
  diasUteisAtraso: number;
}

export interface ForaDoPrazo {
  erp: RegistroErp;
  pncp: RegistroPncp;
  prazoLimite: string;
  diasUteisAtraso: number;
}

export interface OpcoesConciliacao {
  hoje: string;
  toleranciaValorPercentual?: number;
  feriados?: string[];
  limiarSimilaridadeObjeto?: number;
}

export interface ResumoConciliacao {
  total: number;
  casados: number;
  casadosPorAproximacao: number;
  conformes: number;
  comDivergencia: number;
  soNoErp: number;
  soNoErpAtrasados: number;
  soNoPncp: number;
  publicadosForaDoPrazo: number;
  percentualConformidade: number;
}

export interface ResultadoConciliacao {
  casados: Casado[];
  soNoErp: SoNoErp[];
  soNoPncp: RegistroPncp[];
  publicadosForaDoPrazo: ForaDoPrazo[];
  resumo: ResumoConciliacao;
  fundamento: string;
  nota: string;
}

export interface ErroCsv {
  linha: number;
  motivo: string;
}
