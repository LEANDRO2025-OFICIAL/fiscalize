import { desc, eq, sql } from "drizzle-orm";
import { db, garantirRoleSegura } from "./client";
import { calcularHashEvento, canonico, VERSAO_HASH_ATUAL } from "./hash-cadeia";
import { eventoAuditoria } from "./schema";

export interface NovoEvento {
  organizacaoId: string;
  tipo: "criacao" | "alteracao" | "exclusao" | "login" | "designacao" | "medicao" | "evidencia" | "aditivo" | "penalidade";
  entidade: string;
  entidadeId?: string | null;
  atorId?: string | null;
  payload: Record<string, unknown>;
}

type Executor = Pick<typeof db, "execute" | "select" | "insert">;

// Trilha append-only: cada evento carrega o hash do anterior, por órgão. Hash v2 (ver hash-cadeia.ts).
// Dentro de uma transação existente (comOrganizacao), passe `tx` para usar a mesma conexão e manter a atomicidade.
export async function registrarEvento(e: NovoEvento, tx?: Executor): Promise<{ sequencia: number; hash: string }> {
  const corpo = async (t: Executor) => {
    await t.execute(sql`SELECT set_config('app.organizacao_id', ${e.organizacaoId}, true)`);
    await t.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${e.organizacaoId}))`);
    const [ultimo] = await t
      .select({ sequencia: eventoAuditoria.sequencia, hash: eventoAuditoria.hash })
      .from(eventoAuditoria)
      .where(eq(eventoAuditoria.organizacaoId, e.organizacaoId))
      .orderBy(desc(eventoAuditoria.sequencia))
      .limit(1);
    const hashAnterior = ultimo?.hash ?? null;
    const sequencia = Number(ultimo?.sequencia ?? 0) + 1;
    const payload = JSON.stringify(canonico(e.payload));
    const criadoEm = new Date(); // precisão de ms: round-trip exato no timestamptz
    const campos = { organizacaoId: e.organizacaoId, tipo: e.tipo, entidade: e.entidade, entidadeId: e.entidadeId ?? null, atorId: e.atorId ?? null };
    const hash = calcularHashEvento({ ...campos, versaoHash: VERSAO_HASH_ATUAL, payload, hashAnterior, sequencia, criadoEm });
    await t.insert(eventoAuditoria).values({ ...campos, sequencia, payload, hashAnterior, hash, versaoHash: VERSAO_HASH_ATUAL, criadoEm });
    return { sequencia, hash };
  };
  if (tx) return corpo(tx);
  await garantirRoleSegura();
  return db.transaction(corpo);
}
