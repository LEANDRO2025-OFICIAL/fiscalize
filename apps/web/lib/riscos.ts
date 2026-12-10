// Matriz de riscos da execução (migração 0025): leitura e permissão. Regras puras ficam no domínio.
import { and, asc, eq } from "drizzle-orm";
import type { Tx } from "@contratacao/db/client";
import { contratoRisco } from "@contratacao/db/schema";

export const PODE_GERIR_RISCO = ["administrador", "controlador"];
export const PODE_VER_RISCO = ["administrador", "controlador", "fiscal", "leitor"];

export async function listarRiscos(db: Tx, organizacaoId: string, contratoId: string) {
  return db.select({ id: contratoRisco.id, descricao: contratoRisco.descricao, causa: contratoRisco.causa, consequencia: contratoRisco.consequencia, probabilidade: contratoRisco.probabilidade, impacto: contratoRisco.impacto, alocacao: contratoRisco.alocacao, resposta: contratoRisco.resposta, responsavel: contratoRisco.responsavel, situacao: contratoRisco.situacao })
    .from(contratoRisco)
    .where(and(eq(contratoRisco.organizacaoId, organizacaoId), eq(contratoRisco.contratoId, contratoId)))
    .orderBy(asc(contratoRisco.criadoEm));
}
