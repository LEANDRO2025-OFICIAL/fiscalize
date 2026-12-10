// Garantia contratual (migração 0023): leitura para a página e permissão. Regras puras ficam no domínio.
import { and, asc, eq } from "drizzle-orm";
import type { Tx } from "@contratacao/db/client";
import { contratoGarantia } from "@contratacao/db/schema";

export const PODE_GERIR_GARANTIA = ["administrador", "controlador"];

export async function listarGarantias(db: Tx, organizacaoId: string, contratoId: string) {
  return db.select({ id: contratoGarantia.id, modalidade: contratoGarantia.modalidade, valorCentavos: contratoGarantia.valorCentavos, emissor: contratoGarantia.emissor, numeroDocumento: contratoGarantia.numeroDocumento, inicio: contratoGarantia.inicio, vencimento: contratoGarantia.vencimento, situacao: contratoGarantia.situacao })
    .from(contratoGarantia)
    .where(and(eq(contratoGarantia.organizacaoId, organizacaoId), eq(contratoGarantia.contratoId, contratoId)))
    .orderBy(asc(contratoGarantia.vencimento));
}
