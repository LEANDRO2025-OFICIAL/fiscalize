// Designação do fiscal: o papel "fiscal" só opera nos contratos em que está designado
// (contrato.fiscalId ou membro de contrato_equipe com usuarioId).
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import type { Tx } from "@contratacao/db/client";
import { contrato, contratoEquipe } from "@contratacao/db/schema";

export const MSG_NAO_DESIGNADO = "Você não está designado como fiscal deste contrato.";

/**
 * Verdadeiro se o usuário é o fiscal do contrato ou integra a equipe dele.
 * Regra de transição: contrato sem nenhuma designação (fiscalId nulo e nenhum membro da equipe com usuário) permite,
 * para não travar órgãos que ainda não cadastraram a equipe. Contrato inexistente ou de outro órgão: falso.
 */
export async function fiscalPodeOperar(db: Tx, organizacaoId: string, usuarioId: string, contratoId: string, exigirDesignacao = false): Promise<boolean> {
  const [c] = await db.select({ fiscalId: contrato.fiscalId }).from(contrato)
    .where(and(eq(contrato.id, contratoId), eq(contrato.organizacaoId, organizacaoId)));
  if (!c) return false;
  if (c.fiscalId === usuarioId) return true;
  const equipe = await db.select({ usuarioId: contratoEquipe.usuarioId }).from(contratoEquipe)
    .where(and(eq(contratoEquipe.contratoId, contratoId), eq(contratoEquipe.organizacaoId, organizacaoId)));
  if (equipe.some((m) => m.usuarioId === usuarioId)) return true;
  // Membros sem acesso ao sistema (usuarioId nulo) não contam como designação efetiva.
  return !exigirDesignacao && c.fiscalId === null && !equipe.some((m) => m.usuarioId !== null);
}

/** Só age para o papel "fiscal": devolve a resposta 403 se ele não é designado; null caso contrário (outros papéis passam). */
export async function exigirFiscalDesignado(db: Tx, sessao: { papel: string; organizacaoId: string; usuarioId: string }, contratoId: string | null | undefined, exigirDesignacao = false): Promise<NextResponse | null> {
  if (sessao.papel !== "fiscal") return null;
  if (contratoId && await fiscalPodeOperar(db, sessao.organizacaoId, sessao.usuarioId, contratoId, exigirDesignacao)) return null;
  return NextResponse.json({ erro: MSG_NAO_DESIGNADO }, { status: 403 });
}
