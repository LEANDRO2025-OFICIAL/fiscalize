import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import { valorOuPadraoLocal } from "./config-segura";
import * as schema from "./schema";
import { verificarRoleSegura } from "./guarda-role";

export const pool = postgres(valorOuPadraoLocal("DATABASE_URL", "postgres://postgres:postgres@localhost:5432/contratacao"), { max: 10, prepare: false });
export const db = drizzle(pool, { schema });
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Toda consulta de tenant roda aqui: a transação declara o órgão e as policies de RLS filtram no banco.
let roleVerificada: Promise<void> | null = null;
// Em produção, a primeira operação confere a role (superuser/BYPASSRLS/dona). Falha de checagem não é memorizada
// como sucesso; recusa por role insegura permanece recusando.
export function garantirRoleSegura(): Promise<void> {
  roleVerificada ??= verificarRoleSegura((q) => pool.unsafe(q) as unknown as Promise<Array<Record<string, unknown>>>).catch((e) => {
    if (!String(e?.message).startsWith("[segurança]")) roleVerificada = null; // erro transitório: tenta de novo
    throw e;
  });
  return roleVerificada;
}

export async function comOrganizacao<T>(organizacaoId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  await garantirRoleSegura();
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.organizacao_id', ${organizacaoId}, true)`);
    return fn(tx);
  });
}
