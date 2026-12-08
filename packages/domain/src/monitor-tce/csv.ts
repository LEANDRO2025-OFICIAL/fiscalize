import { calcularSituacao } from "./situacao";
import type { Determinacao } from "./tipos";

function celula(v: string | number | null | undefined): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const CABECALHO_CSV = [
  "id", "tribunal", "processo", "deliberacao", "item", "tipo", "dataCiencia", "prazoDias", "diasUteis",
  "vencimento", "diasRestantes", "faixa", "status", "responsavel", "texto", "evidencias", "dataCumprimento",
];

export function exportarCsv(lista: readonly Determinacao[], hoje: string, feriados: readonly string[] = []): string {
  const linhas = [CABECALHO_CSV.map(celula).join(";")];
  for (const d of lista) {
    const s = calcularSituacao(d, hoje, feriados);
    linhas.push(
      [
        d.id, d.tribunal, d.processo, d.deliberacao, d.item, d.tipo, d.dataCiencia, d.prazoDias,
        d.prazoEmDiasUteis ? "sim" : "não", s.vencimento, s.diasRestantes, s.faixa, d.status,
        d.responsavel, d.texto, d.evidencias.join(" | "), d.dataCumprimento,
      ]
        .map(celula)
        .join(";"),
    );
  }
  return linhas.join("\r\n");
}
