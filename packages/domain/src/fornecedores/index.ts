// Concentração de contratos por fornecedor. Funções puras; valores monetários em centavos inteiros.
// Indicador gerencial para apoiar o planejamento: concentração não indica irregularidade por si só.

type Valor = number | string;

export interface ContratoEntrada {
  id: string;
  fornecedorNome: string;
  fornecedorCnpj: string;
  valorGlobal: Valor;
}
export interface AditivoEntrada { contratoId: string; tipo: string; valor: Valor }
export interface PenalidadeEntrada { contratoId: string; situacao?: string }
export interface OcorrenciaEntrada { contratoId: string; status: string }

export interface ResumoFornecedor {
  cnpj: string;
  nome: string;
  contratos: number;
  /** Soma dos valores globais, em centavos. */
  valorTotalCentavos: number;
  /** Participação no valor total do órgão, em % com 2 casas. */
  participacaoPercentual: number;
  aditivos: number;
  /** Soma dos aditivos do tipo acréscimo, em centavos. */
  valorAcrescidoCentavos: number;
  penalidades: number;
  ocorrenciasAbertas: number;
  /** Participação acima do limite de alerta. */
  alertaConcentracao: boolean;
}

export type FaixaHHI = "baixa" | "moderada" | "alta";

export interface Concentracao {
  fornecedores: ResumoFornecedor[];
  valorTotalCentavos: number;
  indiceHHI: number;
  faixa: FaixaHHI;
}

export const LIMITE_ALERTA_PERCENTUAL = 30;

export const AVISO_INDICADOR = "Indicador gerencial para apoiar o planejamento; concentração não indica irregularidade por si só.";

export function normalizarCnpj(c: string): string {
  return c.replace(/\D/g, "");
}

export function paraCentavos(v: Valor | null | undefined): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export function faixaHHI(hhi: number): FaixaHHI {
  if (hhi < 1500) return "baixa";
  if (hhi <= 2500) return "moderada";
  return "alta";
}

const arred2 = (n: number) => Math.round(n * 100) / 100;

export function consolidarPorFornecedor(
  contratos: ContratoEntrada[],
  aditivos: AditivoEntrada[] = [],
  penalidades: PenalidadeEntrada[] = [],
  ocorrencias: OcorrenciaEntrada[] = [],
): Concentracao {
  const cnpjDoContrato = new Map<string, string>();
  const mapa = new Map<string, ResumoFornecedor>();
  for (const c of contratos) {
    const cnpj = normalizarCnpj(c.fornecedorCnpj);
    cnpjDoContrato.set(c.id, cnpj);
    let r = mapa.get(cnpj);
    if (!r) {
      r = { cnpj, nome: c.fornecedorNome, contratos: 0, valorTotalCentavos: 0, participacaoPercentual: 0, aditivos: 0, valorAcrescidoCentavos: 0, penalidades: 0, ocorrenciasAbertas: 0, alertaConcentracao: false };
      mapa.set(cnpj, r);
    }
    r.contratos += 1;
    r.valorTotalCentavos += paraCentavos(c.valorGlobal);
  }
  for (const a of aditivos) {
    const r = mapa.get(cnpjDoContrato.get(a.contratoId) ?? "");
    if (!r) continue;
    r.aditivos += 1;
    if (a.tipo === "acrescimo") r.valorAcrescidoCentavos += paraCentavos(a.valor);
  }
  for (const p of penalidades) {
    const r = mapa.get(cnpjDoContrato.get(p.contratoId) ?? "");
    if (r && p.situacao !== "cancelada") r.penalidades += 1;
  }
  for (const o of ocorrencias) {
    const r = mapa.get(cnpjDoContrato.get(o.contratoId) ?? "");
    if (r && o.status === "aberta") r.ocorrenciasAbertas += 1;
  }

  const lista = [...mapa.values()];
  const total = lista.reduce((s, r) => s + r.valorTotalCentavos, 0);
  let hhi = 0;
  for (const r of lista) {
    const parte = total > 0 ? (r.valorTotalCentavos / total) * 100 : 0;
    hhi += parte * parte;
    r.participacaoPercentual = arred2(parte);
    r.alertaConcentracao = parte > LIMITE_ALERTA_PERCENTUAL;
  }
  lista.sort((a, b) => b.valorTotalCentavos - a.valorTotalCentavos || a.nome.localeCompare(b.nome, "pt-BR"));
  const indiceHHI = Math.min(10000, arred2(hhi));
  return { fornecedores: lista, valorTotalCentavos: total, indiceHHI, faixa: faixaHHI(indiceHHI) };
}
