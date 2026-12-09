import type { ModuloEsfinge, Papel } from "./base";

export type Tribunal = "TCE-MS" | "TCE-SC";
export type SituacaoPrazo = "em_dia" | "a_vencer" | "atrasado" | "concluido";

export interface ModuloUg { modulo: ModuloEsfinge; competencia: string; remetido: boolean; ratificado: boolean }
export interface UgPrazo { id: string; nome: string; tipo: string; tribunal?: Tribunal; modulos: ModuloUg[] }
/** Parâmetro do simulador. Não substitui o calendário oficial do tribunal por módulo e etapa. */
export interface RegraPrazo { diaDoMesSeguinte: number }

export interface LinhaPrazo {
  ugId: string;
  ugNome: string;
  tribunal: Tribunal;
  modulo: ModuloEsfinge;
  competencia: string;
  prazo: string;
  diasParaPrazo: number;
  situacao: SituacaoPrazo;
  proximoPasso: string;
  proximoResponsavel: Papel;
  riscoMulta: boolean;
  nota?: string;
}

export const NOTA_MULTA =
  "Risco de auto de infração eletrônico (Resolução TC-289/2025). A conferir no manual vigente do TCE. Requer revisão humana.";

const DIA = 86_400_000;
const iso = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

function mesIso(competencia: string): [number, number] {
  const m = competencia.length === 7 && /^([1-9]\d{3})-(0[1-9]|1[0-2])$/.exec(competencia);
  if (!m) throw new RangeError("Competência inválida: use AAAA-MM.");
  return [Number(m[1]), Number(m[2])];
}

function utc(data: string): number {
  if (data.length !== 10 || !/^[1-9]\d{3}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(data)) {
    throw new RangeError("Data inválida: use AAAA-MM-DD.");
  }
  const [ano, mes, dia] = data.split("-").map(Number) as [number, number, number];
  const ms = Date.UTC(ano, mes - 1, dia);
  if (iso(ms) !== data) throw new RangeError("Data inválida no calendário.");
  return ms;
}

export function calcularPrazo(competencia: string, diaDoMesSeguinte: number): string {
  const [ano, mes] = mesIso(competencia);
  if (!Number.isInteger(diaDoMesSeguinte) || diaDoMesSeguinte < 1 || diaDoMesSeguinte > 31) {
    throw new RangeError("O dia do prazo deve ser um inteiro entre 1 e 31.");
  }
  if (ano === 9999 && mes === 12) throw new RangeError("O mês seguinte está fora do calendário suportado.");
  const ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return iso(Date.UTC(ano, mes, Math.min(diaDoMesSeguinte, ultimo)));
}

const ORDEM: Record<SituacaoPrazo, number> = { atrasado: 0, a_vencer: 1, em_dia: 2, concluido: 3 };

export function painelPrazos(ugs: UgPrazo[], hoje: string, regraPrazo: RegraPrazo): LinhaPrazo[] {
  const hojeMs = utc(hoje);
  const linhas: LinhaPrazo[] = [];
  for (const ug of ugs) {
    const tribunal = ug.tribunal ?? "TCE-MS";
    for (const m of ug.modulos) {
      const prazo = calcularPrazo(m.competencia, regraPrazo.diaDoMesSeguinte);
      const dias = (utc(prazo) - hojeMs) / DIA;
      const concluido = m.remetido && m.ratificado;
      const situacao: SituacaoPrazo = concluido ? "concluido" : dias < 0 ? "atrasado" : dias <= 5 ? "a_vencer" : "em_dia";
      const [proximoPasso, proximoResponsavel]: [string, Papel] = !m.remetido
        ? ["Gerar e transmitir a remessa do módulo", "responsavel_modulo"]
        : !m.ratificado
          ? ["Ratificar o módulo na UG", "responsavel_modulo"]
          : ["Aguardar ratificação geral, assinaturas e envio final", "controlador"];
      const riscoMulta = tribunal === "TCE-SC" && situacao === "atrasado";
      linhas.push({
        ugId: ug.id, ugNome: ug.nome, tribunal, modulo: m.modulo, competencia: m.competencia,
        prazo, diasParaPrazo: dias, situacao, proximoPasso, proximoResponsavel, riscoMulta,
        ...(riscoMulta ? { nota: NOTA_MULTA } : {}),
      });
    }
  }
  return linhas.sort((a, b) => ORDEM[a.situacao] - ORDEM[b.situacao] || a.diasParaPrazo - b.diasParaPrazo);
}
