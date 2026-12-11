// Agenda de prazos unificada (motor puro): sem relógio, hoje/agora sempre por parâmetro.

export type OrigemPrazo = "contrato" | "obrigacao" | "determinacao" | "pca" | "ocorrencia" | "penalidade" | "garantia" | "reajuste" | "aditivo";
export type SituacaoPrazo = "vencido" | "hoje" | "7dias" | "30dias" | "futuro" | "marco";

export interface PrazoAgenda {
  origem: OrigemPrazo;
  id: string;
  titulo: string;
  /** AAAA-MM-DD */
  data: string;
  href: string;
  contratoId?: string;
}

export interface PrazoConsolidado extends PrazoAgenda {
  situacao: SituacaoPrazo;
  diasRestantes: number;
}

const DIA_MS = 86_400_000;

function diaNumero(data: string): number {
  const [a, m, d] = data.slice(0, 10).split("-").map(Number);
  return Math.floor(Date.UTC(a!, m! - 1, d!) / DIA_MS);
}

export function situacaoPorDias(dias: number): SituacaoPrazo {
  if (dias < 0) return "vencido";
  if (dias === 0) return "hoje";
  if (dias <= 7) return "7dias";
  if (dias <= 30) return "30dias";
  return "futuro";
}

export function consolidarPrazos(prazos: readonly PrazoAgenda[], hoje: string): PrazoConsolidado[] {
  const base = diaNumero(hoje);
  return prazos
    .map((p) => {
      const diasRestantes = diaNumero(p.data) - base;
      return { ...p, diasRestantes, situacao: p.origem === "aditivo" ? "marco" as const : situacaoPorDias(diasRestantes) };
    })
    .sort((a, b) => a.data.localeCompare(b.data) || a.origem.localeCompare(b.origem) || a.id.localeCompare(b.id));
}

export function escaparTextoIcs(t: string): string {
  return t.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r\n|\r|\n/g, "\\n");
}

// Dobra de linha (RFC 5545 3.1): no máximo 75 octetos por linha, continuação com espaço; não corta caractere UTF-8.
export function dobrarLinhaIcs(linha: string): string {
  const partes: string[] = [];
  let atual = "";
  let bytes = 0;
  let limite = 75;
  for (const ch of linha) {
    const n = Buffer.byteLength(ch, "utf8");
    if (bytes + n > limite) {
      partes.push(atual);
      atual = " ";
      bytes = 1;
      limite = 75;
    }
    atual += ch;
    bytes += n;
  }
  partes.push(atual);
  return partes.join("\r\n");
}

function compacta(data: string): string {
  return data.slice(0, 10).replace(/-/g, "");
}

function carimbo(agora: Date): string {
  return agora.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function diaSeguinte(data: string): string {
  return new Date((diaNumero(data) + 1) * DIA_MS).toISOString().slice(0, 10);
}

const rotuloOrigem: Record<OrigemPrazo, string> = {
  contrato: "Contrato", obrigacao: "Obrigação", determinacao: "Determinação",
  pca: "PCA", ocorrencia: "Ocorrência", penalidade: "Penalidade", garantia: "Garantia", reajuste: "Reajuste", aditivo: "Aditivo",
};

export function gerarIcs(prazos: readonly PrazoAgenda[], agora: Date): string {
  const stamp = carimbo(agora);
  const linhas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CicloGov//Agenda de prazos//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Agenda de prazos CicloGov"];
  for (const p of prazos) {
    linhas.push(
      "BEGIN:VEVENT",
      `UID:${p.origem}-${p.id}@ciclogov`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compacta(p.data)}`,
      `DTEND;VALUE=DATE:${compacta(diaSeguinte(p.data))}`,
      `SUMMARY:${escaparTextoIcs(`${rotuloOrigem[p.origem]}: ${p.titulo}`)}`,
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
    );
  }
  linhas.push("END:VCALENDAR");
  return linhas.map(dobrarLinhaIcs).join("\r\n") + "\r\n";
}
