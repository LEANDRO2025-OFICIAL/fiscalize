import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const sql0024 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "migrations", "0024_imr.sql"), "utf8");

describe("migração 0024 (texto)", () => {
  it("é aditiva e idempotente: sem DROP TABLE/COLUMN, TRUNCATE ou DELETE", () => {
    expect(sql0024).not.toMatch(/DROP\s+(TABLE|COLUMN)|TRUNCATE|DELETE\s+FROM/i);
    for (const t of ["contrato_indicador", "medicao_indicador"]) {
      expect(sql0024).toMatch(new RegExp(`CREATE TABLE IF NOT EXISTS ${t}`));
      expect(sql0024).toMatch(new RegExp(`ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY`));
      expect(sql0024).toMatch(new RegExp(`GRANT SELECT, INSERT, UPDATE, DELETE ON ${t} TO fiscalize_app`));
    }
  });
});

// Roda só com um Postgres local já migrado: DIRECT_DATABASE_URL=postgres://postgres@localhost:5433/fiscalize.
// Tudo acontece dentro de uma transação que termina em ROLLBACK, então nada fica gravado.
const url = process.env.DIRECT_DATABASE_URL;
const admin = url ? postgres(url, { max: 1 }) : null;
afterAll(async () => { await admin?.end(); });

const FAIXAS = JSON.stringify([{ ate_percentual_atendido: 70, fator: 0.5 }, { ate_percentual_atendido: 100, fator: 1 }]);

describe.skipIf(!url)("migração 0024 no Postgres local", () => {
  it("aplica duas vezes, valida checks e unicidade e o RLS isola indicadores e apurações por órgão", { timeout: 30_000 }, async () => {
    const ROLLBACK = new Error("rollback");
    await expect(admin!.begin(async (tx) => {
      await tx.unsafe(sql0024);
      await tx.unsafe(sql0024); // reaplicação: idempotência
      for (const t of ["contrato_indicador", "medicao_indicador"]) {
        expect((await tx`select relrowsecurity from pg_class where relname = ${t}`)[0]!.relrowsecurity).toBe(true);
      }

      const sufixo = crypto.randomUUID();
      const [b] = await tx`insert into organizacao(nome, tipo, cnpj) values ('Prefeitura Exemplo B (teste IMR)', 'orgao', ${"eb" + sufixo}) returning id`;
      const [med] = await tx`select id, contrato_id, organizacao_id from medicao limit 1`;
      if (!med) throw new Error("o banco local precisa ter ao menos uma medição (rode o seed)");
      const org = med.organizacao_id as string;
      const contratoId = med.contrato_id as string;
      const medicaoId = med.id as string;

      await tx.unsafe("SET LOCAL ROLE fiscalize_app");
      await tx`select set_config('app.organizacao_id', ${org}, true)`;
      const insInd = (o: string, nome: string, peso: number, faixas = FAIXAS) =>
        tx`insert into contrato_indicador (organizacao_id, contrato_id, nome, meta, peso, faixas) values (${o}, ${contratoId}, ${nome}, 'meta', ${peso}, ${faixas}::text::jsonb) returning id`;
      const insAp = (o: string, indicador: string, pct: number) =>
        tx`insert into medicao_indicador (organizacao_id, medicao_id, indicador_id, percentual_atendido) values (${o}, ${medicaoId}, ${indicador}, ${pct})`;
      const recusa = async (fn: () => PromiseLike<unknown>) => { await tx`savepoint s`; await expect(fn()).rejects.toThrow(); await tx`rollback to savepoint s`; };

      const [ind] = await insInd(org, "Pontualidade", 2);
      await insAp(org, ind!.id as string, 85.5);
      expect((await tx`select percentual_atendido from medicao_indicador`).map((r) => Number(r.percentual_atendido))).toEqual([85.5]);
      // peso, faixas, nome e percentual fora do permitido, e apuração duplicada, são recusados
      await recusa(() => insInd(org, "Peso zero", 0));
      await recusa(() => insInd(org, "   ", 1));
      await recusa(() => insInd(org, "Faixas vazias", 1, "[]"));
      await recusa(() => insInd(org, "Faixas objeto", 1, "{}"));
      await recusa(() => insAp(org, ind!.id as string, 50)); // UNIQUE(medicao_id, indicador_id)
      const [ind2] = await insInd(org, "Qualidade", 1);
      await recusa(() => insAp(org, ind2!.id as string, 100.01));
      await recusa(() => insAp(org, ind2!.id as string, -0.01));
      await insAp(org, ind2!.id as string, 0);

      // outro órgão (org B) não enxerga nem grava em nome do primeiro
      await tx`select set_config('app.organizacao_id', ${b!.id}, true)`;
      expect((await tx`select id from contrato_indicador`).length).toBe(0);
      expect((await tx`select id from medicao_indicador`).length).toBe(0);
      await recusa(() => insInd(org, "Intruso", 1));
      await recusa(() => insAp(org, ind!.id as string, 10));
      expect((await tx`update contrato_indicador set ativo = false returning id`).length).toBe(0);
      expect((await tx`delete from medicao_indicador returning id`).length).toBe(0);
      await tx`select set_config('app.organizacao_id', '', true)`;
      expect((await tx`select id from contrato_indicador`).length).toBe(0);
      throw ROLLBACK;
    })).rejects.toBe(ROLLBACK);
  });
});
