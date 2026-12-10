import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const sql0021 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "migrations", "0021_continuo_reforma_feriados.sql"), "utf8");

describe("migração 0021 (texto)", () => {
  it("é aditiva e idempotente: sem DROP TABLE/COLUMN, TRUNCATE ou DELETE", () => {
    expect(sql0021).not.toMatch(/DROP\s+(TABLE|COLUMN)|TRUNCATE|DELETE\s+FROM/i);
    expect(sql0021).toMatch(/ADD COLUMN IF NOT EXISTS continuo boolean;/);
    expect(sql0021).toMatch(/ADD COLUMN IF NOT EXISTS reforma_edificio_equipamento boolean NOT NULL DEFAULT false;/);
    expect(sql0021).toMatch(/CREATE TABLE IF NOT EXISTS feriado/);
    expect(sql0021).toMatch(/UNIQUE \(organizacao_id, data\)/);
    expect(sql0021).toMatch(/ALTER TABLE feriado ENABLE ROW LEVEL SECURITY/);
    expect(sql0021).toMatch(/GRANT SELECT, INSERT, UPDATE, DELETE ON feriado TO fiscalize_app/);
  });
});

// Roda só com um Postgres local já migrado: DIRECT_DATABASE_URL=postgres://postgres@localhost:5433/fiscalize.
// Tudo acontece dentro de uma transação que termina em ROLLBACK, então nada fica gravado.
const url = process.env.DIRECT_DATABASE_URL;
const admin = url ? postgres(url, { max: 1 }) : null;
afterAll(async () => { await admin?.end(); });

describe.skipIf(!url)("migração 0021 no Postgres local", () => {
  it("reaplica sem erro e o RLS isola o feriado por órgão para a role fiscalize_app", { timeout: 30_000 }, async () => {
    const ROLLBACK = new Error("rollback");
    await expect(admin!.begin(async (tx) => {
      await tx.unsafe(sql0021); // segunda aplicação: idempotência
      const cols = await tx`select column_name, is_nullable, column_default from information_schema.columns where table_name = 'contrato' and column_name in ('continuo','reforma_edificio_equipamento') order by column_name`;
      expect(cols.map((c) => [c.column_name, c.is_nullable])).toEqual([["continuo", "YES"], ["reforma_edificio_equipamento", "NO"]]);
      expect(String(cols[1]!.column_default)).toBe("false");
      expect((await tx`select relrowsecurity from pg_class where relname = 'feriado'`)[0]!.relrowsecurity).toBe(true);

      const [a, b] = await tx`select id from organizacao order by id limit 2`;
      expect(a && b).toBeTruthy();
      await tx.unsafe("SET LOCAL ROLE fiscalize_app");
      await tx`select set_config('app.organizacao_id', ${a!.id}, true)`;
      await tx`insert into feriado (organizacao_id, data, descricao) values (${a!.id}, '2099-01-01', 'teste rls')`;
      expect((await tx`select id from feriado where data = '2099-01-01'`).length).toBe(1);
      // duplicidade na mesma data do mesmo órgão é recusada
      await tx`savepoint s1`;
      await expect(tx`insert into feriado (organizacao_id, data, descricao) values (${a!.id}, '2099-01-01', 'duplicado')`).rejects.toThrow();
      await tx`rollback to savepoint s1`;
      // outro órgão não enxerga o feriado nem grava em nome do primeiro
      await tx`select set_config('app.organizacao_id', ${b!.id}, true)`;
      expect((await tx`select id from feriado where data = '2099-01-01'`).length).toBe(0);
      await tx`savepoint s2`;
      await expect(tx`insert into feriado (organizacao_id, data, descricao) values (${a!.id}, '2099-01-02', 'invasão')`).rejects.toThrow();
      await tx`rollback to savepoint s2`;
      // sem órgão ativo, nada aparece
      await tx`select set_config('app.organizacao_id', '', true)`;
      expect((await tx`select id from feriado`).length).toBe(0);
      throw ROLLBACK;
    })).rejects.toBe(ROLLBACK);
  });
});
