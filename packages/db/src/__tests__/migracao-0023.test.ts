import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const sql0023 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "migrations", "0023_contrato_garantia.sql"), "utf8");

describe("migração 0023 (texto)", () => {
  it("é aditiva e idempotente: sem DROP TABLE/COLUMN, TRUNCATE ou DELETE", () => {
    expect(sql0023).not.toMatch(/DROP\s+(TABLE|COLUMN)|TRUNCATE|DELETE\s+FROM/i);
    expect(sql0023).toMatch(/CREATE TABLE IF NOT EXISTS contrato_garantia/);
    expect(sql0023).toMatch(/ALTER TABLE contrato_garantia ENABLE ROW LEVEL SECURITY/);
    expect(sql0023).toMatch(/GRANT SELECT, INSERT, UPDATE, DELETE ON contrato_garantia TO fiscalize_app/);
  });
});

// Roda só com um Postgres local já migrado: DIRECT_DATABASE_URL=postgres://postgres@localhost:5433/fiscalize.
// Tudo acontece dentro de uma transação que termina em ROLLBACK, então nada fica gravado.
const url = process.env.DIRECT_DATABASE_URL;
const admin = url ? postgres(url, { max: 1 }) : null;
afterAll(async () => { await admin?.end(); });

describe.skipIf(!url)("migração 0023 no Postgres local", () => {
  it("aplica duas vezes, valida os checks e o RLS isola a garantia por órgão para fiscalize_app", { timeout: 30_000 }, async () => {
    const ROLLBACK = new Error("rollback");
    await expect(admin!.begin(async (tx) => {
      await tx.unsafe(sql0023);
      await tx.unsafe(sql0023); // reaplicação: idempotência
      expect((await tx`select relrowsecurity from pg_class where relname = 'contrato_garantia'`)[0]!.relrowsecurity).toBe(true);

      const sufixo = crypto.randomUUID();
      const [b] = await tx`insert into organizacao(nome, tipo, cnpj) values ('Prefeitura Exemplo B (teste garantia)', 'orgao', ${"eb" + sufixo}) returning id`;
      const [contrato] = await tx`select id, organizacao_id from contrato limit 1`;
      if (!contrato) throw new Error("o banco local precisa ter ao menos um contrato (rode o seed)");
      const contratoId = contrato.id as string;
      const dono = [{ organizacao_id: contrato.organizacao_id as string }] as const;

      await tx.unsafe("SET LOCAL ROLE fiscalize_app");
      await tx`select set_config('app.organizacao_id', ${dono[0].organizacao_id}, true)`;
      // modalidade, situação e valor fora do permitido são recusados abaixo
      const ins = (org: string, modalidade: string, valor: number, situacao = "vigente") =>
        tx`insert into contrato_garantia (organizacao_id, contrato_id, modalidade, valor_centavos, inicio, vencimento, situacao) values (${org}, ${contratoId}, ${modalidade}, ${valor}, '2026-01-01', '2027-01-01', ${situacao})`;
      await ins(dono[0].organizacao_id, "seguro_garantia", 500000);
      expect((await tx`select id, situacao from contrato_garantia`).map((r) => r.situacao)).toEqual(["vigente"]);
      // modalidade, situação e valor fora do permitido são recusados
      await tx`savepoint s1`;
      await expect(ins(dono[0].organizacao_id, "penhor", 100)).rejects.toThrow();
      await tx`rollback to savepoint s1`;
      await expect(ins(dono[0].organizacao_id, "fianca_bancaria", 100, "perdida")).rejects.toThrow();
      await tx`rollback to savepoint s1`;
      await expect(ins(dono[0].organizacao_id, "fianca_bancaria", 0)).rejects.toThrow();
      await tx`rollback to savepoint s1`;
      // outro órgão (org B) não enxerga nem grava em nome do primeiro
      await tx`select set_config('app.organizacao_id', ${b!.id}, true)`;
      expect((await tx`select id from contrato_garantia`).length).toBe(0);
      await tx`savepoint s2`;
      await expect(ins(dono[0].organizacao_id, "caucao_dinheiro", 100)).rejects.toThrow();
      await tx`rollback to savepoint s2`;
      await tx`select set_config('app.organizacao_id', '', true)`;
      expect((await tx`select id from contrato_garantia`).length).toBe(0);
      throw ROLLBACK;
    })).rejects.toBe(ROLLBACK);
  });
});
