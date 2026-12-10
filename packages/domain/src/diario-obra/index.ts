import { dataValida } from "../planejamento/tipos";

export const CLIMAS = {
  bom: "Bom",
  chuva_leve: "Chuva leve",
  chuva_forte: "Chuva forte",
  impraticavel: "Impraticável",
} as const;
export type Clima = keyof typeof CLIMAS;
export const LIMITE_TEXTO = 10_000;
export const LIMITE_EFETIVO = 2_147_483_647;
const HORAS_48_EM_MS = 48 * 60 * 60 * 1000;

export interface RegistroDiario {
  data: string;
  clima: Clima;
  efetivoProprio: number;
  efetivoTerceiros: number;
  servicosExecutados: string;
  ocorrencias: string | null;
  equipamentos: string | null;
}

type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string };

function textoValido(valor: unknown): valor is string {
  return typeof valor === "string" && valor.length <= LIMITE_TEXTO && !valor.includes("\0");
}

function efetivoValido(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isInteger(valor) && valor >= 0 && valor <= LIMITE_EFETIVO;
}

export function validarRegistro(entrada: unknown): Resultado<RegistroDiario> {
  if (!entrada || typeof entrada !== "object" || Array.isArray(entrada)) {
    return { ok: false, erro: "Informe os dados do diário." };
  }
  const { data, clima, efetivoProprio, efetivoTerceiros, servicosExecutados, ocorrencias, equipamentos } =
    entrada as Record<string, unknown>;
  if (typeof data !== "string" || data.startsWith("0000-") || !dataValida(data)) {
    return { ok: false, erro: "Informe uma data válida." };
  }
  if (typeof clima !== "string" || !Object.hasOwn(CLIMAS, clima)) {
    return { ok: false, erro: "Selecione uma condição climática válida." };
  }
  if (!efetivoValido(efetivoProprio) || !efetivoValido(efetivoTerceiros)) {
    return { ok: false, erro: "Informe efetivos inteiros e não negativos dentro do limite permitido." };
  }
  if (!textoValido(servicosExecutados) || !servicosExecutados.trim()) {
    return { ok: false, erro: "Informe os serviços executados em até 10.000 caracteres." };
  }
  if ((ocorrencias != null && !textoValido(ocorrencias)) || (equipamentos != null && !textoValido(equipamentos))) {
    return { ok: false, erro: "Preencha ocorrências e equipamentos com textos de até 10.000 caracteres." };
  }
  return {
    ok: true,
    valor: {
      data, clima: clima as Clima, efetivoProprio, efetivoTerceiros,
      servicosExecutados: servicosExecutados.trim(),
      ocorrencias: ocorrencias?.trim() || null,
      equipamentos: equipamentos?.trim() || null,
    },
  };
}

export function validarComplemento(texto: unknown): Resultado<string> {
  return textoValido(texto) && texto.trim()
    ? { ok: true, valor: texto.trim() }
    : { ok: false, erro: "Informe um complemento com até 10.000 caracteres." };
}

export function permiteEdicao(criadoEm: Date, agora: Date): boolean {
  return agora.getTime() < criadoEm.getTime() + HORAS_48_EM_MS;
}

type RegistroResumo = Pick<RegistroDiario, "data" | "clima" | "efetivoProprio" | "efetivoTerceiros">;

export function resumirMes(registros: readonly RegistroResumo[], competencia: string) {
  const dias = registros.filter((registro) => registro.data.slice(0, 7) === competencia);
  if (!dias.length) return null;

  const efetivoTotal = dias.reduce((total, dia) => total + dia.efetivoProprio + dia.efetivoTerceiros, 0);
  return {
    diasRegistrados: dias.length,
    diasImpraticaveis: dias.filter((dia) => dia.clima === "impraticavel").length,
    efetivoMedio: efetivoTotal / dias.length,
  };
}

export type ResumoMensal = NonNullable<ReturnType<typeof resumirMes>>;
