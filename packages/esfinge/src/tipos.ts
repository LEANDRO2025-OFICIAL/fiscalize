// Base de conhecimento do e-Sfinge (TCE-MS). Pacote sem dependências: pode ser
// licenciado como componente/API a fornecedores de ERP sem levar o CicloGov junto.

export type TipoFonte = "resolucao" | "manual" | "comunicado";

/** Documento oficial efetivamente aberto e lido. Nada entra aqui sem URL e data de conferência. */
export interface Fonte {
  id: string;
  tipo: TipoFonte;
  titulo: string;
  numero?: string;
  data: string; // data do ato (AAAA-MM-DD)
  publicacao?: string; // ex.: "DOETC/MS nº 3862, de 20/09/2024"
  url: string;
  conferidaEm: string; // data em que o texto foi lido para montar a base
  observacao?: string;
}

/** Dispositivo normativo citado pela base (artigo, parágrafo, inciso). */
export interface Dispositivo {
  id: string;
  fonteId: string;
  local: string; // ex.: "art. 14, § 1º"
  resumo: string; // paráfrase fiel, em português claro
}

export type Modulo =
  | "Planejamento"
  | "Atos Jurídicos"
  | "Execução Orçamentária"
  | "Registros Contábeis"
  | "Gestão Fiscal"
  | "Atos de Pessoal"
  | "Tributário"
  | "Ratificação";

/** Severidade conforme o art. 2º, XIII, da Res. TCE-MS 225/2024 e a coluna do manual. */
export type Severidade = "impeditiva" | "nao_impeditiva" | "nao_informada";

/** Origem do conteúdo: "manual" = transcrito do Manual oficial; "relato" = prática relatada, não oficial. */
export type Origem = "manual" | "relato";

export interface RegraErro {
  codigo: string; // ex.: "CON164"
  modulo: Modulo;
  /** Fase/assunto da tabela do manual (ex.: "Empenho"). */
  fase: string;
  /** Descrição e condição da regra como estão no manual. */
  descricaoOficial: string;
  condicaoOficial: string;
  /** Explicação em português claro do que o erro significa. */
  significado: string;
  severidade: Severidade;
  /** Onde a regra está: fonte + página/item. */
  fonteId: string;
  localNaFonte: string;
  /** Dispositivos normativos que sustentam a exigência. */
  dispositivos: string[];
  /** Passos práticos de correção. */
  comoCorrigir: string[];
  origem: Origem;
}

export interface VersaoBase {
  id: string;
  manualFonteId: string;
  geradaEm: string;
  totalRegras: number;
}
