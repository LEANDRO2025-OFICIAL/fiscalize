import { ROTULOS_TIPO_ADITIVO } from "../aditivos";
import { formatarDataCsv, gerarCsv, neutralizarFormula, type ValorCelula } from "../exportacao/csv";

export const SLUG_DEMONSTRACAO = "demonstracao";
export const ITENS_POR_PAGINA = 25;
export const LIMITE_CSV = 5000;
export const TAMANHO_BUSCA = 100;

export const secoes = {
  contratos: "Contratos",
  atas: "Atas de registro de preços",
  pagamentos: "Ordem cronológica de pagamentos",
} as const;

export type Secao = keyof typeof secoes;
export function secaoPublica(valor: string): valor is Secao {
  return Object.hasOwn(secoes, valor);
}

export function slugValido(valor: unknown): valor is string {
  return typeof valor === "string" && /^[a-z0-9-]{3,40}$/.test(valor);
}

export function validarSlugPublico(valor: unknown): string | null | undefined {
  if (valor === "" || valor === null) return null;
  if (slugValido(valor) && valor !== SLUG_DEMONSTRACAO) return valor;
  return undefined;
}

export function filtrosPublicos(q?: string, pagina?: string) {
  const numero = Number(pagina);
  return {
    q: (q ?? "").replaceAll("\0", "").trim().slice(0, TAMANHO_BUSCA),
    pagina: Number.isInteger(numero) && numero >= 1 && numero <= 1_000_000 ? numero : 1,
  };
}

type DataPublica = string | Date;
interface Vigencia {
  vigencia_inicio: DataPublica;
  vigencia_fim: DataPublica;
}
interface AditivoPublico {
  numero: number;
  tipo: string;
  assinatura: string;
  vigenciaFim: string | null;
  acrescimo: string | null;
  supressao: string | null;
  valor: string | null;
}
export interface ContratoPublico extends Vigencia {
  numero: string;
  objeto: string;
  fornecedor: string | null;
  cnpj: string | null;
  valor_global: string;
  situacao: string;
  aditivos: AditivoPublico[];
}
export interface AtaPublica extends Vigencia {
  numero: string;
  ano: number;
  objeto: string;
  fornecedor: string | null;
  valor_registrado: string;
  valor_utilizado: string;
}
export interface PagamentoPublico {
  posicao: string | null;
  contrato: string;
  valor_liquido: string;
  exigivel_em: DataPublica;
  pago_em: DataPublica | null;
  justificativa: string | null;
}
export interface RegistrosPublicos {
  contratos: ContratoPublico;
  atas: AtaPublica;
  pagamentos: PagamentoPublico;
}

const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
});
const moedaInteira = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const valorMoeda = (reais: string, csv: boolean) => {
  if (!/^-?[0-9]+(?:\.[0-9]+)?$/.test(reais)) return "";
  const [inteira, centavos = ""] = reais.split(".");
  const fracao = centavos.padEnd(2, "0");
  const milhar = moedaInteira.format(BigInt(inteira!));
  const sinal = inteira === "-0" ? "-" : "";
  return csv ? `${inteira},${fracao}` : `R$ ${sinal}${milhar},${fracao}`;
};
const reais = (centavos: string) => {
  const digitos = centavos.padStart(3, "0");
  return `${digitos.slice(0, -2)}.${digitos.slice(-2)}`;
};

const situacoes: Record<string, string> = { vigente: "Vigente", suspenso: "Suspenso", encerrado: "Encerrado" };

export interface TabelaPublica {
  colunas: readonly string[];
  linhas: ValorCelula[][];
}

type Coluna<T> = readonly [rotulo: string, valor: (linha: T, csv: boolean) => ValorCelula];
const vigencia: Coluna<Vigencia>[] = [
  ["Início da vigência", (r) => formatarDataCsv(r.vigencia_inicio)],
  ["Fim da vigência", (r) => formatarDataCsv(r.vigencia_fim)],
];
const colunas: { [S in Secao]: Coluna<RegistrosPublicos[S]>[] } = {
  contratos: [
    ["Número", (r) => r.numero],
    ["Objeto", (r) => r.objeto],
    ["Fornecedor", (r) => r.fornecedor],
    ["CNPJ", (r) => r.cnpj],
    ["Valor global (R$)", (r, csv) => valorMoeda(r.valor_global, csv)],
    ...vigencia,
    ["Situação", (r) => situacoes[r.situacao] ?? r.situacao],
    ["Aditivos formalizados", (r) => r.aditivos.map((a) => [
      `Nº ${a.numero}`, ROTULOS_TIPO_ADITIVO[a.tipo] ?? a.tipo, formatarDataCsv(a.assinatura),
      a.vigenciaFim && `Novo fim ${formatarDataCsv(a.vigenciaFim)}`,
      a.acrescimo && a.acrescimo !== "0" && `Acréscimo ${valorMoeda(reais(a.acrescimo), false)}`,
      a.supressao && a.supressao !== "0" && `Supressão ${valorMoeda(reais(a.supressao), false)}`,
      a.valor && `Valor registrado ${valorMoeda(a.valor, false)}`,
    ].filter(Boolean).join(" · ")).join("\n")],
  ],
  atas: [
    ["Número/ano", (r) => `${r.numero}/${r.ano}`],
    ["Objeto", (r) => r.objeto],
    ["Fornecedor", (r) => r.fornecedor],
    ...vigencia,
    ["Valor registrado (R$)", (r, csv) => valorMoeda(r.valor_registrado, csv)],
    ["Valor utilizado (R$)", (r, csv) => valorMoeda(r.valor_utilizado, csv)],
  ],
  pagamentos: [
    ["Posição", (r) => r.posicao],
    ["Contrato", (r) => r.contrato],
    ["Valor líquido (R$)", (r, csv) => valorMoeda(r.valor_liquido, csv)],
    ["Exigível em", (r) => dataHora.format(new Date(r.exigivel_em))],
    ["Pago em", (r) => r.pago_em ? dataHora.format(new Date(r.pago_em)) : null],
    ["Justificativa da quebra de ordem", (r) => r.justificativa],
  ],
};

export function montarTabela<S extends Secao>(secao: S, registros: readonly RegistrosPublicos[S][], csv = false): TabelaPublica {
  const campos = colunas[secao];
  return {
    colunas: campos.map(([rotulo]) => rotulo),
    linhas: registros.map((registro) => campos.map(([, valor]) => valor(registro, csv))),
  };
}

export function csvPublico(tabela: TabelaPublica): string {
  return gerarCsv(tabela.colunas.map((rotulo, indice) => ({
    rotulo,
    valor: (linha: ValorCelula[]) => {
      const valor = linha[indice];
      // Verifica também fórmulas precedidas de espaço ou caracteres de controle.
      return typeof valor === "string" && (neutralizarFormula(valor) !== valor || /^[\s\u0000-\u001f]*[=+@＝＋－＠-]/u.test(valor))
        ? `'${valor}` : valor;
    },
  })), tabela.linhas);
}
