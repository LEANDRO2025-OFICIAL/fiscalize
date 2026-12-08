import { createHash } from "node:crypto";

// Hash da cadeia de auditoria, versionado.
//  v1 (eventos antigos): sha256(hashAnterior + payload + sequencia).
//  v2 (novos): sha256 de um JSON canônico que também cobre órgão, tipo, entidade, entidadeId, atorId e criadoEm.
// Função única compartilhada por quem grava (auditoria.ts) e por quem verifica (dossiê).
export const VERSAO_HASH_ATUAL = 2;

export interface CamposHash {
  versaoHash?: number | null;
  organizacaoId: string;
  tipo: string;
  entidade: string;
  entidadeId?: string | null;
  atorId?: string | null;
  payload: string;
  hashAnterior: string | null;
  sequencia: number | string | bigint;
  criadoEm: Date | string;
}

export function canonico(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canonico);
  if (v !== null && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return Object.keys(o).sort().reduce<Record<string, unknown>>((a, k) => ((a[k] = canonico(o[k])), a), {});
  }
  return v;
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export function calcularHashEvento(e: CamposHash): string {
  const sequencia = Number(e.sequencia);
  const versao = e.versaoHash ?? 1;
  if (versao === 1) return createHash("sha256").update(e.hashAnterior ?? "").update(e.payload).update(String(sequencia)).digest("hex");
  if (versao === 2) {
    const criadoEm = e.criadoEm instanceof Date ? e.criadoEm.toISOString() : new Date(e.criadoEm).toISOString();
    return sha(JSON.stringify(canonico({
      v: 2,
      organizacaoId: e.organizacaoId,
      tipo: e.tipo,
      entidade: e.entidade,
      entidadeId: e.entidadeId ?? null,
      atorId: e.atorId ?? null,
      criadoEm,
      payload: e.payload,
      hashAnterior: e.hashAnterior ?? null,
      sequencia,
    })));
  }
  throw new Error(`versão de hash desconhecida: ${versao}`); // falha fechado
}

export interface EventoVerificavel extends CamposHash { hash: string }

// Verifica a cadeia inteira (ordenada por sequência). Devolve a sequência onde quebrou, ou null se íntegra.
export function verificarCadeiaEventos(eventos: EventoVerificavel[]): { ok: boolean; falhaEm: number | null } {
  let anterior: string | null = null;
  let viuV2 = false;
  for (const e of eventos) {
    // Monotonicidade: depois do primeiro evento v2, um v1 é rebaixamento forjado e quebra a cadeia.
    const versao = e.versaoHash ?? 1;
    if (viuV2 && versao < 2) return { ok: false, falhaEm: Number(e.sequencia) };
    if (versao >= 2) viuV2 = true;
    let esperado: string;
    try { esperado = calcularHashEvento({ ...e, hashAnterior: anterior }); } catch { return { ok: false, falhaEm: Number(e.sequencia) }; }
    if (e.hash !== esperado || (e.hashAnterior ?? null) !== anterior) return { ok: false, falhaEm: Number(e.sequencia) };
    anterior = e.hash;
  }
  return { ok: true, falhaEm: null };
}
