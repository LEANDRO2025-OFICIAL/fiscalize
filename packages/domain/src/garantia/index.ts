import { lerNumero } from "../orcamento-obra";

// Garantia contratual (motor puro): sem relógio, "hoje" (AAAA-MM-DD) sempre por parâmetro.
// O percentual sobre o valor global é só informativo: o sistema não impõe limite.

export const DIAS_AVISO_GARANTIA = 30;
export type SituacaoGarantia = "vencida" | "vence_em_breve" | "ok" | "liberada" | "executada";
export type SituacaoRegistro = "vigente" | "liberada" | "executada";

const DIA_MS = 86_400_000;
function diaNumero(data: string): number {
  const [a, m, d] = data.slice(0, 10).split("-").map(Number);
  return Math.floor(Date.UTC(a!, m! - 1, d!) / DIA_MS);
}

export function diasParaVencer(vencimento: string, hoje: string): number {
  return diaNumero(vencimento) - diaNumero(hoje);
}

/** Garantia liberada ou executada não alerta; a vigente fica vencida, a vencer em até 30 dias, ou ok. */
export function situacaoGarantia(g: { vencimento: string; situacao?: SituacaoRegistro }, hoje: string): SituacaoGarantia {
  if (g.situacao === "liberada") return "liberada";
  if (g.situacao === "executada") return "executada";
  const dias = diasParaVencer(g.vencimento, hoje);
  if (dias < 0) return "vencida";
  if (dias <= DIAS_AVISO_GARANTIA) return "vence_em_breve";
  return "ok";
}

/** Valor da garantia sobre o valor global do contrato, em %. Informativo. Nulo se o valor global não for positivo. */
export function percentualSobreValorGlobal(valorCentavos: number, valorGlobal: string | number): number | null {
  const global = Number(valorGlobal);
  if (!Number.isFinite(global) || global <= 0) return null;
  return Math.round((valorCentavos / (global * 100)) * 10_000) / 100;
}

/** Garantia vigente que vence antes do fim da vigência do contrato deixa o contrato descoberto no fim. */
export function venceAntesDoFimDoContrato(g: { vencimento: string; situacao?: SituacaoRegistro }, dataFimContrato: string): boolean {
  return (g.situacao ?? "vigente") === "vigente" && g.vencimento.slice(0, 10) < dataFimContrato.slice(0, 10);
}

export const ROTULO_MODALIDADE: Record<string, string> = {
  caucao_dinheiro: "Caução em dinheiro",
  titulo_divida_publica: "Título da dívida pública",
  seguro_garantia: "Seguro-garantia",
  fianca_bancaria: "Fiança bancária",
};

export type GarantiaValidada = { ok: true; modalidade: string; valorCentavos: number; emissor: string | null; numeroDocumento: string | null; inicio: string; vencimento: string } | { ok: false; erro: string };
const DATA = /^\d{4}-\d{2}-\d{2}$/;
function dataReal(s: string): boolean {
  if (!DATA.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Valida o corpo do cadastro. O valor chega em reais (número ou texto com vírgula) e vira centavos inteiros. */
export function validarGarantia(corpo: Record<string, unknown> | null | undefined): GarantiaValidada {
  const modalidade = String(corpo?.modalidade ?? "");
  if (!(modalidade in ROTULO_MODALIDADE)) return { ok: false, erro: "Modalidade inválida." };
  // Número JSON vale como está; texto aceita 1.234,56, 1234.56 e 12.5 (mesma leitura da planilha de itens).
  const valor = typeof corpo?.valor === "number" ? corpo.valor : lerNumero(String(corpo?.valor ?? ""));
  if (!Number.isFinite(valor) || valor <= 0) return { ok: false, erro: "Informe um valor maior que zero." };
  const valorCentavos = Math.round(valor * 100);
  if (valorCentavos > Number.MAX_SAFE_INTEGER) return { ok: false, erro: "Valor grande demais." };
  const inicio = String(corpo?.inicio ?? "").trim();
  const vencimento = String(corpo?.vencimento ?? "").trim();
  if (!dataReal(inicio) || !dataReal(vencimento)) return { ok: false, erro: "Informe início e vencimento no formato AAAA-MM-DD." };
  if (vencimento < inicio) return { ok: false, erro: "O vencimento não pode ser anterior ao início." };
  const emissor = String(corpo?.emissor ?? "").replace(/\s+/g, " ").trim().slice(0, 160) || null;
  const numeroDocumento = String(corpo?.numeroDocumento ?? "").trim().slice(0, 80) || null;
  return { ok: true, modalidade, valorCentavos, emissor, numeroDocumento, inicio, vencimento };
}
