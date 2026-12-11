import { LIMITES_PLANILHA } from "@contratacao/domain/src/orcamento-obra";
import { dataValida } from "@contratacao/domain/src/planejamento/tipos";
import { uuidValido } from "@/lib/planejamento-controle";

export function registro(valor: unknown): Record<string, unknown> | null {
  return valor && typeof valor === "object" && !Array.isArray(valor) ? valor as Record<string, unknown> : null;
}

export function textoAta(v: unknown, limite: number) {
  const texto = typeof v === "string" ? v.trim() : "";
  return texto && texto.length <= limite && !texto.includes("\x00") ? texto : null;
}

export function dataAta(v: unknown): v is string {
  return typeof v === "string" && v >= "0001-01-01" && dataValida(v);
}

export function quantidadeAta(v: unknown) {
  const s = typeof v === "string" || typeof v === "number" ? String(v).trim().replace(",", ".") : "";
  return /^\d{1,10}(?:\.\d{1,4})?$/.test(s) && Number(s) > 0 && Number(s) <= LIMITES_PLANILHA.quantidade ? s : null;
}

export function validarAta(b: Record<string, unknown> | null) {
  if (!b) return null;
  const numero = textoAta(b.numero, 40), objeto = textoAta(b.objeto, 600), fornecedorNome = textoAta(b.fornecedorNome, 200);
  const documento = textoAta(b.fornecedorCnpj, 18);
  const fornecedorCnpj = documento?.replace(/[./-]/g, "");
  const ano = inteiro(b.ano, 9999);
  const { dataAssinatura, vigenciaFim, situacao = "ativa" } = b;
  const prorrogadaAte = b.prorrogadaAte === "" ? null : b.prorrogadaAte ?? null;
  if (!numero || !objeto || !fornecedorNome || !fornecedorCnpj || !/^\d{14}$/.test(fornecedorCnpj) || !ano
    || !dataAta(dataAssinatura) || !dataAta(vigenciaFim) || vigenciaFim < dataAssinatura
    || (prorrogadaAte !== null && (!dataAta(prorrogadaAte) || prorrogadaAte <= vigenciaFim))
    || (situacao !== "ativa" && situacao !== "cancelada")) return null;
  return { numero, ano, objeto, fornecedorNome, fornecedorCnpj, dataAssinatura, vigenciaFim, prorrogadaAte, situacao: situacao === "cancelada" ? "cancelada" as const : "ativa" as const };
}

function inteiro(v: unknown, maximo: number) {
  const n = typeof v === "number" ? v : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : NaN;
  return Number.isInteger(n) && n > 0 && n <= maximo ? n : null;
}

export function validarItem(entrada: unknown) {
  const b = registro(entrada);
  if (!b) return null;
  const numeroItem = inteiro(b.numeroItem, 2_147_483_647), descricao = textoAta(b.descricao, LIMITES_PLANILHA.descricao);
  const unidade = textoAta(b.unidade, LIMITES_PLANILHA.unidade), quantidadeRegistrada = quantidadeAta(b.quantidadeRegistrada);
  const centavos = typeof b.valorUnitarioCentavos === "number" || typeof b.valorUnitarioCentavos === "string" ? String(b.valorUnitarioCentavos) : "";
  if (!numeroItem || !descricao || !unidade || !quantidadeRegistrada || !/^\d{1,15}$/.test(centavos)
    || Number(centavos) > LIMITES_PLANILHA.valorUnitario * 100) return null;
  return { numeroItem, descricao, unidade, quantidadeRegistrada, valorUnitarioCentavos: centavos };
}

export function validarSelecao(entrada: unknown) {
  const b = registro(entrada);
  if (!b) return null;
  const quantidade = quantidadeAta(b.quantidade);
  if (typeof b.ataItemId !== "string" || !uuidValido(b.ataItemId) || !quantidade) return null;
  return { ataItemId: b.ataItemId.toLowerCase(), quantidade };
}

export function validarConsumo(b: Record<string, unknown> | null, hoje: string) {
  const item = validarSelecao(b);
  const documento = textoAta(b?.documento, 300);
  const data = b?.data;
  const contratoId = b?.contratoId === "" ? null : b?.contratoId ?? null;
  if (!item || !documento || !dataAta(data) || data > hoje
    || (contratoId !== null && (typeof contratoId !== "string" || !uuidValido(contratoId)))) return null;
  return { ...item, documento, data, contratoId };
}

export function validarGeracao(b: Record<string, unknown> | null, hoje: string) {
  if (!b || !Array.isArray(b.itens) || b.itens.length < 1 || b.itens.length > LIMITES_PLANILHA.linhas) return null;
  const itens = b.itens.map(validarSelecao);
  if (itens.some((i) => i === null) || new Set(itens.map((i) => i?.ataItemId)).size !== itens.length) return null;
  const numero = textoAta(b.numero, 40);
  const { categoria, dataAssinatura, dataFim } = b;
  if (!numero || (categoria !== "bens" && categoria !== "servico" && categoria !== "engenharia")
    || !dataAta(dataAssinatura) || dataAssinatura > hoje || !dataAta(dataFim) || dataFim < dataAssinatura) return null;
  return { itens: itens.filter((i) => i !== null), numero, categoria, dataAssinatura, dataFim };
}
