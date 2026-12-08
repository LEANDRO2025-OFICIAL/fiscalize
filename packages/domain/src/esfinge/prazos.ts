import type { ModuloEsfinge, Papel } from "./base";

export type Tribunal = "TCE-MS" | "TCE-SC";
export type SituacaoPrazo = "em_dia" | "a_vencer" | "atrasado" | "concluido";

export interface ModuloUg { modulo: ModuloEsfinge; competencia: string; remetido: boolean; ratificado: boolean }
export interface UgPrazo { id: string; nome: string; tipo: string; tribunal?: Tribunal; modulos: ModuloUg[] }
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
const utc = (iso: string): number => {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d);
};
const iso = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

export function calcularPrazo(competencia: string, diaDoMesSeguinte: number): string {
  const [y, m] = competencia.split("-").map(Number) as [number, number];
  const ultimo = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return iso(Date.UTC(y, m, Math.min(Math.max(1, diaDoMesSeguinte), ultimo)));
}

const ORDEM: Record<SituacaoPrazo, number> = { atrasado: 0, a_vencer: 1, em_dia: 2, concluido: 3 };

export function painelPrazos(ugs: UgPrazo[], hoje: string, regraPrazo: RegraPrazo): LinhaPrazo[] {
  const linhas: LinhaPrazo[] = [];
  for (const ug of ugs) {
    const tribunal = ug.tribunal ?? "TCE-MS";
    for (const m of ug.modulos) {
      const prazo = calcularPrazo(m.competencia, regraPrazo.diaDoMesSeguinte);
      const dias = Math.round((utc(prazo) - utc(hoje)) / DIA);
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
