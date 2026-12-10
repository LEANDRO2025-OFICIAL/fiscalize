import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const sql0025 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "migrations", "0025_contrato_risco.sql"), "utf8");

describe("migração 0025 (texto)", () => {
  it("é aditiva e idempotente: sem DROP TABLE/COLUMN, TRUNCATE ou DELETE", () => {
    expect(sql0025).not.toMatch(/DROP\s+(TABLE|COLUMN)|TRUNCATE|DELETE\s+FROM/i);
    expect(sql0025).toMatch(/CREATE TABLE IF NOT EXISTS contrato_risco/);
    expect(sql0025).toMatch(/ALTER TABLE contrato_risco ENABLE ROW LEVEL SECURITY/);
    expect(sql0025).toMatch(/GRANT SELECT, INSERT, UPDATE, DELETE ON contrato_risco TO fiscalize_app/);
  });
});

// Roda só com um Postgres local já migrado: DIRECT_DATABASE_URL=postgres://postgres@localhost:5433/fiscalize.
// Tudo acontece dentro de uma transação que termina em ROLLBACK, então nada fica gravado.
const url = process.env.DIRECT_DATABASE_URL;
const admin = url ? postgres(url, { max: 1 }) : null;
afterAll(async () => { await admin?.end(); });

describe.skipIf(!url)("migração 0025 no Postgres local", () => {
  it("aplica duas vezes, valida checks e o RLS isola os riscos por órgão", { timeout: 30_000 }, async () => {
    const ROLLBACK = new Error("rollback");
    await expect(admin!.begin(async (tx) => {
      await tx.unsafe(sql0025);
      await tx.unsafe(sql0025); // reaplicação: idempotência
      expect((await tx`select relrowsecurity from pg_class where relname = 'contrato_risco'`)[0]!.relrowsecurity).toBe(true);

      const sufixo = crypto.randomUUID();
      const [b] = await tx`insert into organizacao(nome, tipo, cnpj) values ('Prefeitura Exemplo B (teste riscos)', 'orgao', ${"eb" + sufixo}) returning id`;
      const [c] = await tx`select id, organizacao_id from contrato limit 1`;
      if (!c) throw new Error("o banco local precisa ter ao menos um contrato (rode o seed)");
      const org = c.organizacao_id as string;
      const contratoId = c.id as string;

      await tx.unsafe("SET LOCAL ROLE fiscalize_app");
      await tx`select set_config('app.organizacao_id', ${org}, true)`;
      const ins = (o: string, v: { descricao?: string; p?: number; i?: number; alocacao?: string; situacao?: string } = {}) =>
        tx`insert into contrato_risco (organizacao_id, contrato_id, descricao, probabilidade, impacto, alocacao, situacao)
           values (${o}, ${contratoId}, ${v.descricao ?? "Atraso"}, ${v.p ?? 3}, ${v.i ?? 3}, ${v.alocacao ?? "contratada"}, ${v.situacao ?? "aberto"}) returning id, situacao, atualizado_em`;
      const recusa = async (fn: () => PromiseLike<unknown>) => { await tx`savepoint s`; await expect(fn()).rejects.toThrow(); await tx`rollback to savepoint s`; };

      const [ok] = await ins(org);
      expect(ok!.situacao).toBe("aberto"); // default
      await ins(org, { p: 1, i: 5, alocacao: "compartilhado", situacao: "materializado" });
      await recusa(() => ins(org, { p: 0 }));
      await recusa(() => ins(org, { p: 6 }));
      await recusa(() => ins(org, { i: 0 }));
      await recusa(() => ins(org, { i: 6 }));
      await recusa(() => ins(org, { alocacao: "terceiro" }));
      await recusa(() => ins(org, { situacao: "aberta" }));
      await recusa(() => ins(org, { descricao: "   " }));
      expect((await tx`select id from contrato_risco`).length).toBe(2);

      // outro órgão (org B) não enxerga nem grava em nome do primeiro
      await tx`select set_config('app.organizacao_id', ${b!.id}, true)`;
      expect((await tx`select id from contrato_risco`).length).toBe(0);
      await recusa(() => ins(org));
      expect((await tx`update contrato_risco set situacao = 'encerrado' returning id`).length).toBe(0);
      expect((await tx`delete from contrato_risco returning id`).length).toBe(0);
      await tx`select set_config('app.organizacao_id', '', true)`;
      expect((await tx`select id from contrato_risco`).length).toBe(0);
      throw ROLLBACK;
    })).rejects.toBe(ROLLBACK);
  });
});
