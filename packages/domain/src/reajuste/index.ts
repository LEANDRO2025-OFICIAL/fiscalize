import { dataValida } from "../planejamento/tipos";

export { dataValida as dataBaseValida };
export const INDICES_REAJUSTE = ["IPCA", "INPC", "IGP-M", "INCC-DI"] as const;
export type IndiceReajuste = (typeof INDICES_REAJUSTE)[number];

function aniversario(dataBase: string, ano: number): string {
  const anoISO = String(ano).padStart(4, "0");
  const data = anoISO + dataBase.slice(4);
  return dataBase.endsWith("-02-29") && !dataValida(data) ? anoISO + "-02-28" : data;
}

export function primeiraAnualidade(dataBase: string): string {
  return aniversario(dataBase, Number(dataBase.slice(0, 4)) + 1);
}

export function anualidadeCompletada(dataBase: string, referencia: string): string | null {
  if (!dataValida(dataBase) || !dataValida(referencia) || referencia < primeiraAnualidade(dataBase)) return null;
  const ano = Number(referencia.slice(0, 4));
  const data = aniversario(dataBase, ano);
  return data <= referencia ? data : aniversario(dataBase, ano - 1);
}

function numeroIndice(valor: unknown) {
  const texto = typeof valor === "number" || typeof valor === "string" ? String(valor).trim().replace(",", ".") : "";
  if (!/^\d{1,12}(?:\.\d{1,8})?$/.test(texto)) return null;
  const [inteiro, fracao = ""] = texto.split(".");
  const unidades = BigInt(inteiro! + fracao.padEnd(8, "0"));
  return unidades > 0n ? unidades : null;
}

function decimal(unidades: bigint, escala: number) {
  const sinal = unidades < 0n ? "-" : "";
  const digitos = (unidades < 0n ? -unidades : unidades).toString().padStart(escala + 1, "0");
  return sinal + digitos.slice(0, -escala) + "." + digitos.slice(-escala);
}

export function formatarCentavos(centavos: number): string {
  const valor = BigInt(centavos);
  return `R$ ${(valor / 100n).toLocaleString("pt-BR")},${String(valor % 100n).padStart(2, "0")}`;
}

export interface CalculoReajuste {
  dataBase: string;
  anualidade: string;
  indice: IndiceReajuste;
  indiceInicial: string;
  indiceFinal: string;
  percentual: string;
  saldoAnteriorCentavos: number;
  saldoNovoCentavos: number;
  valorAnteriorCentavos: number;
  valorNovoCentavos: number;
}

type Resultado = { ok: true; calculo: CalculoReajuste } | { ok: false; erro: string };

export function calcularReajuste(dados: {
  dataBase: string | null;
  referencia: string;
  indice: unknown;
  indiceInicial: unknown;
  indiceFinal: unknown;
  valorGlobalCentavos: number;
  saldoCentavos: number;
}): Resultado {
  if (!dados.dataBase || !dataValida(dados.dataBase)) return { ok: false, erro: "Cadastre a data-base do orçamento." };
  const anualidade = anualidadeCompletada(dados.dataBase, dados.referencia);
  if (!anualidade) return { ok: false, erro: "A primeira anualidade ainda não foi completada." };

  const indice = INDICES_REAJUSTE.find((item) => item === dados.indice);
  if (!indice) return { ok: false, erro: "Selecione um índice válido." };
  const inicial = numeroIndice(dados.indiceInicial);
  const final = numeroIndice(dados.indiceFinal);
  if (inicial === null || final === null) {
    return { ok: false, erro: "Informe números-índice positivos com até 8 casas decimais." };
  }

  const { valorGlobalCentavos, saldoCentavos } = dados;
  if (!Number.isSafeInteger(valorGlobalCentavos) || !Number.isSafeInteger(saldoCentavos)
    || saldoCentavos < 0 || saldoCentavos > valorGlobalCentavos) {
    return { ok: false, erro: "Os valores do contrato estão fora dos limites do cálculo." };
  }

  // Aplica o fator só ao saldo. O global preserva o valor da parcela já executada.
  const saldoNovo = (BigInt(saldoCentavos) * final + inicial / 2n) / inicial;
  const globalNovo = BigInt(valorGlobalCentavos - saldoCentavos) + saldoNovo;
  if (globalNovo > BigInt(Number.MAX_SAFE_INTEGER)) {
    return { ok: false, erro: "O valor reajustado excede o limite do cálculo." };
  }

  const variacao = final - inicial;
  const magnitude = variacao < 0n ? -variacao : variacao;
  const percentual = ((magnitude * 10_000_000_000n + inicial / 2n) / inicial) * (variacao < 0n ? -1n : 1n);
  return { ok: true, calculo: {
    dataBase: dados.dataBase, anualidade, indice,
    indiceInicial: decimal(inicial, 8), indiceFinal: decimal(final, 8),
    percentual: decimal(percentual, 8),
    saldoAnteriorCentavos: saldoCentavos, saldoNovoCentavos: Number(saldoNovo),
    valorAnteriorCentavos: valorGlobalCentavos, valorNovoCentavos: Number(globalNovo),
  } };
}
