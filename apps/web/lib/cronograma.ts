import { and, asc, eq } from "drizzle-orm";
import type { Tx } from "@contratacao/db/client";
import { contratoCronograma } from "@contratacao/db/schema";

export const PODE_GERIR_CRONOGRAMA = ["administrador", "controlador"];
export const PODE_VER_CRONOGRAMA = [...PODE_GERIR_CRONOGRAMA, "fiscal", "leitor"];

export function listarCronograma(db: Tx, organizacaoId: string, contratoId: string) {
  return db.select({
    competencia: contratoCronograma.competencia,
    percentualFisicoPrevisto: contratoCronograma.percentualFisicoPrevisto,
    valorPrevisto: contratoCronograma.valorPrevisto,
  }).from(contratoCronograma)
    .where(and(eq(contratoCronograma.organizacaoId, organizacaoId), eq(contratoCronograma.contratoId, contratoId)))
    .orderBy(asc(contratoCronograma.competencia));
}
