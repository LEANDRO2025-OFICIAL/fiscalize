import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const sql0022 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "migrations", "0022_contrato_equipe.sql"), "utf8");

describe("migração 0022 (texto)", () => {
  it("é aditiva e idempotente: sem DROP TABLE/COLUMN, TRUNCATE ou DELETE", () => {
    expect(sql0022).not.toMatch(/DROP\s+(TABLE|COLUMN)|TRUNCATE|DELETE\s+FROM/i);
    expect(sql0022).toMatch(/CREATE TABLE IF NOT EXISTS contrato_equipe/);
    expect(sql0022).toMatch(/ALTER TABLE contrato_equipe ENABLE ROW LEVEL SECURITY/);
    expect(sql0022).toMatch(/GRANT SELECT, INSERT, UPDATE, DELETE ON contrato_equipe TO fiscalize_app/);
  });
});

// Roda só com um Postgres local já migrado: DIRECT_DATABASE_URL=postgres://postgres@localhost:5433/fiscalize.
// Tudo acontece dentro de uma transação que termina em ROLLBACK, então nada fica gravado.
const url = process.env.DIRECT_DATABASE_URL;
const admin = url ? postgres(url, { max: 1 }) : null;
afterAll(async () => { await admin?.end(); });

describe.skipIf(!url)("migração 0022 no Postgres local", () => {
  it("aplica duas vezes, valida a função e o RLS isola a equipe por órgão para fiscalize_app", { timeout: 30_000 }, async () => {
    const ROLLBACK = new Error("rollback");
    await expect(admin!.begin(async (tx) => {
      await tx.unsafe(sql0022);
      await tx.unsafe(sql0022); // reaplicação: idempotência
      expect((await tx`select relrowsecurity from pg_class where relname = 'contrato_equipe'`)[0]!.relrowsecurity).toBe(true);

      const sufixo = crypto.randomUUID();
      const [b] = await tx`insert into organizacao(nome, tipo, cnpj) values ('Prefeitura Exemplo B (teste equipe)', 'orgao', ${"eb" + sufixo}) returning id`;
      const [contrato] = await tx`select id, organizacao_id from contrato limit 1`;
      if (!contrato) throw new Error("o banco local precisa ter ao menos um contrato (rode o seed)");
      const contratoId = contrato.id as string;
      const dono = [{ organizacao_id: contrato.organizacao_id as string }] as const;

      await tx.unsafe("SET LOCAL ROLE fiscalize_app");
      await tx`select set_config('app.organizacao_id', ${dono[0].organizacao_id}, true)`;
      await tx`insert into contrato_equipe (organizacao_id, contrato_id, funcao, nome) values (${dono[0].organizacao_id}, ${contratoId}, 'gestor', 'Gestor de Exemplo')`;
      expect((await tx`select id from contrato_equipe`).length).toBe(1);
      // função fora da lista é recusada
      await tx`savepoint s1`;
      await expect(tx`insert into contrato_equipe (organizacao_id, contrato_id, funcao, nome) values (${dono[0].organizacao_id}, ${contratoId}, 'chefe', 'Fulano')`).rejects.toThrow();
      await tx`rollback to savepoint s1`;
      // outro órgão não enxerga nem grava em nome do primeiro
      await tx`select set_config('app.organizacao_id', ${b!.id}, true)`;
      expect((await tx`select id from contrato_equipe`).length).toBe(0);
      await tx`savepoint s2`;
      await expect(tx`insert into contrato_equipe (organizacao_id, contrato_id, funcao, nome) values (${dono[0].organizacao_id}, ${contratoId}, 'fiscal_tecnico', 'Invasor')`).rejects.toThrow();
      await tx`rollback to savepoint s2`;
      await tx`select set_config('app.organizacao_id', '', true)`;
      expect((await tx`select id from contrato_equipe`).length).toBe(0);
      throw ROLLBACK;
    })).rejects.toBe(ROLLBACK);
  });
});
