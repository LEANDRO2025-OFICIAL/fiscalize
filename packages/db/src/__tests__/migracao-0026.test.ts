import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const sql0026 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "migrations", "0026_cronograma.sql"), "utf8");

describe("migração 0026 (texto)", () => {
  it("é aditiva e idempotente: sem DROP TABLE/COLUMN, TRUNCATE ou DELETE", () => {
    expect(sql0026).not.toMatch(/DROP\s+(TABLE|COLUMN)|TRUNCATE|DELETE\s+FROM/i);
    expect(sql0026).toMatch(/CREATE TABLE IF NOT EXISTS contrato_cronograma/);
    expect(sql0026).toMatch(/ALTER TABLE contrato_cronograma ENABLE ROW LEVEL SECURITY/);
    expect(sql0026).toMatch(/GRANT SELECT, INSERT, UPDATE, DELETE ON contrato_cronograma TO fiscalize_app/);
  });
});

// Roda só com um Postgres local já migrado: DIRECT_DATABASE_URL=postgres://postgres@localhost:5433/fiscalize.
// Tudo acontece dentro de uma transação que termina em ROLLBACK, então nada fica gravado.
const url = process.env.DIRECT_DATABASE_URL;
const admin = url ? postgres(url, { max: 1 }) : null;
afterAll(async () => { await admin?.end(); });

describe.skipIf(!url)("migração 0026 no Postgres local", () => {
  it("aplica duas vezes, valida checks e o RLS isola o cronograma por órgão", { timeout: 30_000 }, async () => {
    const ROLLBACK = new Error("rollback");
    await expect(admin!.begin(async (tx) => {
      await tx.unsafe(sql0026);
      await tx.unsafe(sql0026); // reaplicação: idempotência
      expect((await tx`select relrowsecurity from pg_class where relname = 'contrato_cronograma'`)[0]!.relrowsecurity).toBe(true);

      const sufixo = crypto.randomUUID();
      const [b] = await tx`insert into organizacao(nome, tipo, cnpj) values ('Prefeitura Exemplo B (teste cronograma)', 'orgao', ${"eb" + sufixo}) returning id`;
      const [c] = await tx`select id, organizacao_id from contrato limit 1`;
      if (!c) throw new Error("o banco local precisa ter ao menos um contrato (rode o seed)");
      const org = c.organizacao_id as string;
      const contratoId = c.id as string;

      await tx.unsafe("SET LOCAL ROLE fiscalize_app");
      await tx`select set_config('app.organizacao_id', ${org}, true)`;
      const ins = (o: string, { competencia = "2090-01", percentual = "35", valor = "1200" } = {}) =>
        tx`insert into contrato_cronograma (organizacao_id, contrato_id, competencia, percentual_fisico_previsto, valor_previsto)
           values (${o}, ${contratoId}, ${competencia}, ${percentual}, ${valor}) returning id, criado_em`;
      const recusa = async (fn: () => PromiseLike<unknown>) => {
        await tx`savepoint s`;
        await expect(fn()).rejects.toThrow();
        await tx`rollback to savepoint s`;
      };

      const [ok] = await ins(org);
      expect(ok!.criado_em).toBeInstanceOf(Date);
      await ins(org, { competencia: "2090-02", percentual: "100", valor: "0" });
      await recusa(() => ins(org)); // UNIQUE por contrato e competência
      await recusa(() => ins(org, { competencia: "2090-03", percentual: "-0.01" }));
      await recusa(() => ins(org, { competencia: "2090-03", percentual: "100.01" }));
      await recusa(() => ins(org, { competencia: "2090-03", valor: "-0.01" }));
      await recusa(() => ins(org, { competencia: "2090-03", valor: "NaN" }));
      await recusa(() => ins(org, { competencia: "2090-13" }));
      await recusa(() => ins(org, { competencia: "0000-03" }));
      expect((await tx`select id from contrato_cronograma where contrato_id = ${contratoId} and competencia in ('2090-01', '2090-02')`).length).toBe(2);

      // outro órgão (org B) não enxerga nem grava em nome do primeiro
      await tx`select set_config('app.organizacao_id', ${b!.id}, true)`;
      expect((await tx`select id from contrato_cronograma`).length).toBe(0);
      await recusa(() => ins(org, { competencia: "2090-03" }));
      await recusa(() => ins(b!.id as string, { competencia: "2090-03" }));
      expect((await tx`update contrato_cronograma set valor_previsto = 0 returning id`).length).toBe(0);
      expect((await tx`delete from contrato_cronograma returning id`).length).toBe(0);
      await tx`select set_config('app.organizacao_id', '', true)`;
      expect((await tx`select id from contrato_cronograma`).length).toBe(0);
      throw ROLLBACK;
    })).rejects.toBe(ROLLBACK);
  });
});
