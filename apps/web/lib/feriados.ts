// Feriados do órgão (migração 0021): validação da entrada e leitura para o prazo de defesa da multa.
import { asc, eq } from "drizzle-orm";
import type { Tx } from "@contratacao/db/client";
import { feriado } from "@contratacao/db/schema";

export const PODE_GERIR_FERIADOS = ["administrador"];

export type FeriadoValidado = { ok: true; data: string; descricao: string } | { ok: false; erro: string };

export function validarFeriado(corpo: Record<string, unknown> | null | undefined): FeriadoValidado {
  const data = String(corpo?.data ?? "").trim();
  const descricao = String(corpo?.descricao ?? "").trim().slice(0, 120);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data);
  const t = m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null;
  if (!m || !t || t.toISOString().slice(0, 10) !== data || Number(m[1]) < 2000 || Number(m[1]) > 2100) return { ok: false, erro: "Data inválida." };
  if (!descricao) return { ok: false, erro: "Informe a descrição do feriado." };
  return { ok: true, data, descricao };
}

// `db` é a transação aberta por comOrganizacao (RLS por órgão); o filtro explícito é a segunda barreira.
export async function listarFeriados(db: Tx, organizacaoId: string) {
  return db.select({ id: feriado.id, data: feriado.data, descricao: feriado.descricao })
    .from(feriado).where(eq(feriado.organizacaoId, organizacaoId)).orderBy(asc(feriado.data));
}
