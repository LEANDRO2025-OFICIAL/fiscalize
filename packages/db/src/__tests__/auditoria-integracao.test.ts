import { describe, it, expect, afterAll } from "vitest";
import postgres from "postgres";

// Integração: exige banco migrado (DIRECT_DATABASE_URL). Sem a variável, é ignorado.
const url = process.env.DIRECT_DATABASE_URL;
describe.skipIf(!url)("trilha de auditoria no banco", () => {
  const sql = postgres(url ?? "postgres://x", { max: 1 });
  afterAll(async () => { await sql.end(); });

  it("triggers recusam UPDATE, DELETE e TRUNCATE até para a dona; eventos v2 gravados pelo app verificam", { timeout: 30_000 }, async () => {
    process.env.DATABASE_URL = url;
    const { registrarEvento } = await import("../auditoria");
    const { pool, comOrganizacao } = await import("../client");
    const { verificarCadeiaEventos } = await import("../hash-cadeia");
    const { eventoAuditoria } = await import("../schema");
    const { asc, eq } = await import("drizzle-orm");
    try {
      const [org] = await sql`insert into organizacao(nome,tipo,cnpj) values ('teste-auditoria','orgao',${'t' + crypto.randomUUID()}) returning id`;
      const orgId = org!.id as string;
      await registrarEvento({ organizacaoId: orgId, tipo: "criacao", entidade: "t", payload: { a: 1 } });
      await comOrganizacao(orgId, (tx) => registrarEvento({ organizacaoId: orgId, tipo: "alteracao", entidade: "t", payload: { b: 2 } }, tx));
      const eventos = await comOrganizacao(orgId, (tx) => tx.select().from(eventoAuditoria).where(eq(eventoAuditoria.organizacaoId, orgId)).orderBy(asc(eventoAuditoria.sequencia)));
      expect(eventos).toHaveLength(2);
      expect(eventos.every((e) => e.versaoHash === 2)).toBe(true);
      expect(verificarCadeiaEventos(eventos)).toEqual({ ok: true, falhaEm: null });
      await expect(sql`update evento_auditoria set tipo='exclusao' where organizacao_id=${orgId}`).rejects.toThrow(/append-only/);
      await expect(sql`delete from evento_auditoria where organizacao_id=${orgId}`).rejects.toThrow(/append-only/);
      await expect(sql`truncate evento_auditoria`).rejects.toThrow(/append-only/);
    } finally {
      await pool.end();
    }
  });
});
