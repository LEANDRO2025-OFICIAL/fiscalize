import { fatorGlobal, fatorIndicador, type Faixa } from "../imr";

// Concentração de contratos por fornecedor. Funções puras; valores monetários em centavos inteiros.
// Indicador gerencial para apoiar o planejamento: concentração não indica irregularidade por si só.

type Valor = number | string;

export interface ContratoEntrada {
  id: string;
  fornecedorNome: string;
  fornecedorCnpj: string;
  valorGlobal: Valor;
}
export interface AditivoEntrada { contratoId: string; tipo: string; valor: Valor; quantidade?: number }
export interface PenalidadeEntrada { contratoId: string; situacao?: string; quantidade?: number }
export interface OcorrenciaEntrada { contratoId: string; status: string; quantidade?: number }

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
    r.aditivos += a.quantidade ?? 1;
    if (a.tipo === "acrescimo") r.valorAcrescidoCentavos += paraCentavos(a.valor);
  }
  for (const p of penalidades) {
    const r = mapa.get(cnpjDoContrato.get(p.contratoId) ?? "");
    if (r && p.situacao !== "cancelada") r.penalidades += p.quantidade ?? 1;
  }
  for (const o of ocorrencias) {
    const r = mapa.get(cnpjDoContrato.get(o.contratoId) ?? "");
    if (r && o.status === "aberta") r.ocorrenciasAbertas += o.quantidade ?? 1;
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

export const AVISO_DESEMPENHO = "Indicadores informativos, não substituem a avaliação formal do fornecedor";
const CPF_MASCARADO = "***.***.***-**";

export function mascararCpfNoTexto(texto: string): string {
  return texto.replace(/(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)/g, CPF_MASCARADO);
}

export function documentoFornecedor(documento: string): string {
  const digitos = normalizarCnpj(documento);
  if (digitos.length === 11) return CPF_MASCARADO;
  return digitos.length === 14 ? digitos : "";
}

type PorContrato<T> = ReadonlyArray<T & { contratoId: string }>;

export interface DesempenhoEntrada {
  contratos: readonly ContratoEntrada[];
  medicoes: PorContrato<{ valorGlosa: Valor }>;
  apuracoes: PorContrato<{ peso: Valor; faixas: readonly Faixa[]; percentualAtendido: Valor; quantidade: number }>;
  ocorrencias: PorContrato<{ quantidade: number }>;
  penalidades: PorContrato<{ tipo: string; quantidade: number }>;
  atrasos: PorContrato<{ dias: number; quantidade: number }>;
}

/** Combina totais por contrato. Cada apuração contribui com o peso do seu indicador. */
export function desempenhoFornecedor(entrada: DesempenhoEntrada) {
  const porDocumento = new Map<string, {
    contratoReferencia: string;
    documento: string;
    nome: string;
    contratos: number;
    valorGlobalCentavos: number;
    glosasCentavos: number;
    ocorrencias: number;
    penalidades: Map<string, number>;
    imr: Array<{ peso: number; fator: number }>;
    diasAtraso: number;
    obrigacoesVencidas: number;
  }>();
  const documentoPorContrato = new Map<string, string>();

  for (const c of entrada.contratos) {
    const documento = normalizarCnpj(c.fornecedorCnpj);
    // Contratos sem documento válido não permitem identificar um fornecedor em comum.
    const chave = documento.length === 11 || documento.length === 14 ? documento : c.id;
    documentoPorContrato.set(c.id, chave);
    let resumo = porDocumento.get(chave);
    if (!resumo) {
      resumo = {
        contratoReferencia: c.id, documento: documentoFornecedor(documento), nome: mascararCpfNoTexto(c.fornecedorNome), contratos: 0,
        valorGlobalCentavos: 0, glosasCentavos: 0, ocorrencias: 0, penalidades: new Map(),
        imr: [], diasAtraso: 0, obrigacoesVencidas: 0,
      };
      porDocumento.set(chave, resumo);
    }
    resumo.contratos += 1;
    resumo.valorGlobalCentavos += paraCentavos(c.valorGlobal);
  }

  const localizar = (contratoId: string) => porDocumento.get(documentoPorContrato.get(contratoId) ?? "");
  for (const m of entrada.medicoes) {
    const resumo = localizar(m.contratoId);
    if (resumo) resumo.glosasCentavos += paraCentavos(m.valorGlosa);
  }
  for (const a of entrada.apuracoes) {
    const resumo = localizar(a.contratoId);
    if (resumo) resumo.imr.push({
      peso: Number(a.peso) * a.quantidade,
      fator: fatorIndicador(a.faixas, Number(a.percentualAtendido)),
    });
  }
  for (const o of entrada.ocorrencias) {
    const resumo = localizar(o.contratoId);
    if (resumo) resumo.ocorrencias += o.quantidade;
  }
  for (const p of entrada.penalidades) {
    const resumo = localizar(p.contratoId);
    if (!resumo) continue;
    const tipo = mascararCpfNoTexto(p.tipo.trim()) || "Tipo não informado";
    resumo.penalidades.set(tipo, (resumo.penalidades.get(tipo) ?? 0) + p.quantidade);
  }
  for (const a of entrada.atrasos) {
    const resumo = localizar(a.contratoId);
    if (!resumo) continue;
    resumo.diasAtraso += a.dias;
    resumo.obrigacoesVencidas += a.quantidade;
  }

  return Array.from(porDocumento.values(), ({ imr, diasAtraso, obrigacoesVencidas, penalidades, ...resumo }) => ({
    ...resumo,
    fatorImr: imr.length > 0 ? fatorGlobal(imr) : null,
    penalidadesPorTipo: Array.from(penalidades, ([tipo, quantidade]) => ({ tipo, quantidade }))
      .sort((a, b) => a.tipo.localeCompare(b.tipo, "pt-BR")),
    atrasoMedioDias: obrigacoesVencidas > 0 ? diasAtraso / obrigacoesVencidas : null,
  }));
}

export type DesempenhoFornecedor = ReturnType<typeof desempenhoFornecedor>[number];
