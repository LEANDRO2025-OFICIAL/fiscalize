// Lê o que o servidor colar ou enviar (texto do retorno, JSON, CSV) e acha as
// ocorrências de regra de consistência. Não depende de formato fixo: o retorno
// muda conforme o ERP e a versão do sistema.

export interface Ocorrencia {
  codigo: string; // normalizado: "CON164"
  linha: number; // 1-based, no texto lido
  trecho: string; // linha original (até 400 caracteres)
  ente?: string; // UG/entidade, quando o retorno traz
  competencia?: string; // "2026-03" quando o retorno traz
}

const RE_CON = /\bCON\s?-?\s?(\d{2,4})\b/gi;
const RE_COMP = /\b(0?[1-9]|1[0-2])\/(20\d{2})\b|\b(20\d{2})-(0[1-9]|1[0-2])\b/;
const RE_UG = /\b(?:UG|unidade gestora|entidade|ente)\s*[:=-]?\s*([\p{L}\d][\p{L}\d .\-/]{1,80})/iu;

export const normalizarCodigo = (n: string): string => `CON${n.padStart(3, "0")}`;

function achatar(valor: unknown, saida: string[]): void {
  if (valor === null || valor === undefined) return;
  if (typeof valor === "string" || typeof valor === "number") { saida.push(String(valor)); return; }
  if (Array.isArray(valor)) { for (const v of valor) achatar(v, saida); return; }
  if (typeof valor === "object") {
    const partes: string[] = [];
    const filhos: unknown[] = [];
    for (const [k, v] of Object.entries(valor as Record<string, unknown>)) {
      if (v !== null && typeof v === "object") filhos.push(v);
      else if (v !== undefined && v !== null) partes.push(`${k}: ${String(v)}`);
    }
    if (partes.length) saida.push(partes.join(" | "));
    for (const f of filhos) achatar(f, saida);
  }
}

/** Converte JSON em linhas legíveis (uma por objeto); outros formatos passam como estão. */
export function paraLinhas(conteudo: string): string[] {
  const t = conteudo.replace(/^﻿/, "").trim();
  if (t.startsWith("{") || t.startsWith("[")) {
    try {
      const linhas: string[] = [];
      achatar(JSON.parse(t), linhas);
      return linhas;
    } catch { /* não era JSON válido: segue como texto */ }
  }
  return t.split(/\r?\n/);
}

export function lerOcorrencias(conteudo: string, limite = 5000): Ocorrencia[] {
  const linhas = paraLinhas(conteudo);
  const achadas: Ocorrencia[] = [];
  let enteAtual: string | undefined;
  let compAtual: string | undefined;
  for (let i = 0; i < linhas.length && achadas.length < limite; i++) {
    const l = linhas[i] ?? "";
    const ug = RE_UG.exec(l);
    if (ug?.[1]) enteAtual = ug[1].trim();
    const c = RE_COMP.exec(l);
    if (c) compAtual = c[2] ? `${c[2]}-${c[1]!.padStart(2, "0")}` : `${c[3]}-${c[4]}`;
    for (const m of l.matchAll(RE_CON)) {
      achadas.push({
        codigo: normalizarCodigo(m[1]!),
        linha: i + 1,
        trecho: l.trim().slice(0, 400),
        ...(enteAtual ? { ente: enteAtual } : {}),
        ...(compAtual ? { competencia: compAtual } : {}),
      });
    }
  }
  return achadas;
}
