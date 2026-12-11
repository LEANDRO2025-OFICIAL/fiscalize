export type SituacaoVigencia = "vigente" | "a_vencer" | "vencida";
export type SituacaoSaldo = "normal" | "acima_de_80" | "esgotado";

const DIA_MS = 86_400_000;
export const MARCOS_ATA = [90, 60, 30] as const;
const ESCALA = 10_000n;

type EntradaItem = { quantidadeRegistrada: string; quantidadeConsumida: string; valorUnitarioCentavos: string };

export function vigencia(ata: { vigenciaFim: string; prorrogadaAte?: string | null }, hoje: string) {
  const fim = ata.prorrogadaAte ?? ata.vigenciaFim;
  const diasRestantes = (Date.parse(fim) - Date.parse(hoje)) / DIA_MS;
  const situacao: SituacaoVigencia = diasRestantes < 0 ? "vencida" : diasRestantes <= 90 ? "a_vencer" : "vigente";
  return { fim, diasRestantes, situacao };
}

export function marcosVigencia(ata: { dataAssinatura: string; vigenciaFim: string; prorrogadaAte?: string | null }) {
  const fim = Date.parse(ata.prorrogadaAte ?? ata.vigenciaFim);
  const porData = new Map<string, (typeof MARCOS_ATA)[number]>();
  for (const dias of MARCOS_ATA) {
    const data = new Date(fim - dias * DIA_MS).toISOString().slice(0, 10);
    porData.set(data < ata.dataAssinatura ? ata.dataAssinatura : data, dias);
  }
  return [...porData].map(([data, dias]) => ({ dias, data }));
}

function unidades(v: string): bigint {
  const [inteira, fracao = ""] = v.split(".");
  return BigInt(inteira!) * ESCALA + BigInt(fracao.padEnd(4, "0"));
}

function decimal(v: bigint, escala: number) {
  const digitos = v.toString().padStart(escala + 1, "0");
  return `${digitos.slice(0, -escala)}.${digitos.slice(-escala)}`;
}

export function emReais(centavos: string) {
  return decimal(BigInt(centavos), 2);
}

export function valorItemCentavos(quantidade: string, valorUnitarioCentavos: string): bigint {
  return (unidades(quantidade) * BigInt(valorUnitarioCentavos) + ESCALA / 2n) / ESCALA;
}

export function calcularItem(item: EntradaItem) {
  const registrada = unidades(item.quantidadeRegistrada);
  const consumida = unidades(item.quantidadeConsumida);
  const valorRegistrado = valorItemCentavos(item.quantidadeRegistrada, item.valorUnitarioCentavos);
  const valorConsumido = valorItemCentavos(item.quantidadeConsumida, item.valorUnitarioCentavos);
  const situacaoSaldo: SituacaoSaldo = consumida >= registrada ? "esgotado" : consumida * 5n > registrada * 4n ? "acima_de_80" : "normal";
  return {
    quantidadeRegistrada: decimal(registrada, 4),
    quantidadeConsumida: decimal(consumida, 4),
    quantidadeSaldo: decimal(registrada - consumida, 4),
    valorRegistradoCentavos: valorRegistrado.toString(),
    valorConsumidoCentavos: valorConsumido.toString(),
    valorSaldoCentavos: (valorRegistrado - valorConsumido).toString(),
    consumoPercentual: Number(consumida) / Number(registrada) * 100,
    situacaoSaldo,
  };
}

export function calcularAta<T extends EntradaItem & { unidade: string }>(itens: readonly T[]) {
  const porUnidade = new Map<string, { registrada: bigint; consumida: bigint }>();
  let valorRegistrado = 0n, valorConsumido = 0n, pesoRegistrado = 0n, pesoConsumido = 0n;
  const calculados = itens.map((item) => {
    const calculo = calcularItem(item);
    const grupo = porUnidade.get(item.unidade) ?? { registrada: 0n, consumida: 0n };
    const registrada = unidades(item.quantidadeRegistrada), consumida = unidades(item.quantidadeConsumida);
    grupo.registrada += registrada;
    grupo.consumida += consumida;
    porUnidade.set(item.unidade, grupo);
    valorRegistrado += BigInt(calculo.valorRegistradoCentavos);
    valorConsumido += BigInt(calculo.valorConsumidoCentavos);
    pesoRegistrado += registrada * BigInt(item.valorUnitarioCentavos);
    pesoConsumido += consumida * BigInt(item.valorUnitarioCentavos);
    return { ...item, ...calculo };
  });
  // Preços ponderam o percentual geral. Se todos forem zero, cada item tem peso igual.
  const consumoPercentual = pesoRegistrado > 0n ? Number(pesoConsumido) / Number(pesoRegistrado) * 100
    : calculados.reduce((soma, item) => soma + item.consumoPercentual, 0) / (calculados.length || 1);
  const esgotada = calculados.length > 0 && calculados.every((i) => i.situacaoSaldo === "esgotado");
  const acimaDe80 = pesoRegistrado > 0n ? pesoConsumido * 5n > pesoRegistrado * 4n : consumoPercentual > 80;
  const situacaoSaldo: SituacaoSaldo = esgotada ? "esgotado" : acimaDe80 ? "acima_de_80" : "normal";
  return {
    itens: calculados,
    quantidades: [...porUnidade].map(([unidade, q]) => ({
      unidade, registrada: decimal(q.registrada, 4), consumida: decimal(q.consumida, 4), saldo: decimal(q.registrada - q.consumida, 4),
    })),
    valorRegistradoCentavos: valorRegistrado.toString(),
    valorConsumidoCentavos: valorConsumido.toString(),
    valorSaldoCentavos: (valorRegistrado - valorConsumido).toString(),
    consumoPercentual, situacaoSaldo,
  };
}


export function calcularRegistroAta<T extends EntradaItem & { unidade: string }>(
  ata: { vigenciaFim: string; prorrogadaAte?: string | null }, itens: readonly T[], hoje: string,
) {
  const prazo = vigencia(ata, hoje);
  return { vigencia: prazo, ...calcularAta(itens.map((i) => ({ ...i, vigencia: prazo }))) };
}

export type EventoAta =
  | { tipo: "prorrogacao"; prorrogadaAte: string }
  | { tipo: "cancelamento"; prorrogadaAte: null };

export function situacaoEfetiva(ata: {
  prorrogadaAte: string | null;
  situacao: "ativa" | "cancelada";
}, eventos: readonly EventoAta[]) {
  let { prorrogadaAte, situacao } = ata;
  for (const evento of eventos) {
    if (evento.tipo === "cancelamento") situacao = "cancelada";
    else if (!prorrogadaAte || evento.prorrogadaAte > prorrogadaAte) prorrogadaAte = evento.prorrogadaAte;
  }
  return { prorrogadaAte, situacao };
}
