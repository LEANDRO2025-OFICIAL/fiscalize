import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";
import { readFileSync } from "node:fs";

const sql0027 = readFileSync(new URL("../migrations/0027_diario_obra.sql", import.meta.url), "utf8");

describe("migração 0027 (texto)", () => {
  it("é aditiva e protege os dois registros com RLS", () => {
    expect(sql0027).not.toMatch(/DROP\s+(TABLE|COLUMN)|TRUNCATE|DELETE\s+FROM/i);
    for (const tabela of ["diario_obra", "diario_obra_complemento"]) {
      expect(sql0027).toContain(`CREATE TABLE IF NOT EXISTS ${tabela} (`);
      expect(sql0027).toContain(`ALTER TABLE ${tabela} ENABLE ROW LEVEL SECURITY`);
    }
    expect(sql0027).toContain("GRANT SELECT, INSERT ON diario_obra, diario_obra_complemento TO fiscalize_app");
  });
});

// Postgres local já migrado. Cada teste desfaz todos os dados ao final.
const url = process.env.DIRECT_DATABASE_URL;
const admin = url ? postgres(url, { max: 1 }) : null;
afterAll(async () => { await admin?.end(); });

describe.skipIf(!url)("migração 0027 no Postgres local", () => {
  it("reaplica, valida checks e protege as duas tabelas por órgão e por prazo", { timeout: 30_000 }, async () => {
    const rollback = new Error("rollback");
    await expect(admin!.begin(async (tx) => {
      await tx.unsafe(sql0027);
      await tx.unsafe(sql0027);
      const rls = await tx`select relrowsecurity from pg_class where relname in ('diario_obra', 'diario_obra_complemento')`;
      expect(rls).toEqual([{ relrowsecurity: true }, { relrowsecurity: true }]);

      const sufixo = crypto.randomUUID();
      const orgao = async (prefixo: string) => (await tx`insert into organizacao(nome, tipo, cnpj)
        values ('Órgão fictício', 'orgao', ${prefixo + sufixo}) returning id`)[0]!.id as string;
      const orgA = await orgao("a");
      const orgB = await orgao("b");
      const [autor] = await tx`insert into usuario(organizacao_id, nome, email, papel)
        values (${orgA}, 'Fiscal fictício', ${sufixo + "@teste.local"}, 'fiscal') returning id`;
      const [c] = await tx`insert into contrato(organizacao_id, numero, objeto, fornecedor_nome, fornecedor_cnpj,
        valor_global, data_assinatura, data_fim, categoria)
        values (${orgA}, ${sufixo}, 'Obra fictícia', 'Fornecedor fictício', ${sufixo},
        1000, '2090-01-01', '2090-12-31', 'engenharia') returning id`;

      const ins = (org: string, { data = "2090-01-01", clima = "bom", proprio = 1, terceiros = 0 } = {}) =>
        tx`insert into diario_obra (id, organizacao_id, contrato_id, data, clima, efetivo_proprio, efetivo_terceiros,
          servicos_executados, autor_id, criado_em)
          values (default, ${org}, ${c!.id}, ${data}, ${clima}, ${proprio}, ${terceiros}, 'Montagem', ${autor!.id}, default)
          on conflict (contrato_id, data) do nothing returning id, criado_em`;
      const complemento = (org: string, diarioId: string) =>
        tx`insert into diario_obra_complemento (id, organizacao_id, diario_id, texto, autor_id, criado_em)
          values (default, ${org}, ${diarioId}, 'Complemento fictício', ${autor!.id}, default) returning id`;
      const recusa = async (fn: () => PromiseLike<unknown>) => {
        await tx`savepoint s`;
        await expect(fn()).rejects.toThrow();
        await tx`rollback to savepoint s`;
        await tx`release savepoint s`;
      };

      const [antigo] = await ins(orgA, { data: "2090-01-02" });
      await tx`update diario_obra set criado_em = clock_timestamp() - interval '48 hours' where id = ${antigo!.id}`;

      await tx`set local role fiscalize_app`;
      await tx`select set_config('app.organizacao_id', ${orgA}, true)`;
      const [recente] = await ins(orgA);
      expect(recente!.criado_em).toBeInstanceOf(Date);
      expect(await ins(orgA)).toHaveLength(0);
      await recusa(() => ins(orgA, { data: "2090-01-03", clima: "inválido" }));
      await recusa(() => ins(orgA, { data: "2090-01-03", proprio: -1 }));
      await recusa(() => ins(orgA, { data: "2090-01-03", terceiros: -1 }));

      expect(await tx`update diario_obra set clima = 'chuva_forte' where id = ${recente!.id} returning id`).toHaveLength(1);
      expect(await tx`update diario_obra set clima = 'chuva_forte' where id = ${antigo!.id} returning id`).toHaveLength(0);
      await recusa(() => tx`update diario_obra set criado_em = now() where id = ${antigo!.id}`);
      await recusa(() => tx`delete from diario_obra where id = ${antigo!.id}`);
      expect(await complemento(orgA, antigo!.id as string)).toHaveLength(1);
      await recusa(() => tx`update diario_obra_complemento set texto = 'Mudança'`);

      await tx`select set_config('app.organizacao_id', ${orgB}, true)`;
      expect(await tx`select id from diario_obra`).toHaveLength(0);
      expect(await tx`select id from diario_obra_complemento`).toHaveLength(0);
      await recusa(() => ins(orgA, { data: "2090-01-03" }));
      await recusa(() => ins(orgB, { data: "2090-01-03" }));
      await recusa(() => complemento(orgA, antigo!.id as string));
      await recusa(() => complemento(orgB, antigo!.id as string));
      expect(await tx`update diario_obra set clima = 'impraticavel' returning id`).toHaveLength(0);

      await tx`select set_config('app.organizacao_id', '', true)`;
      expect(await tx`select id from diario_obra`).toHaveLength(0);
      expect(await tx`select id from diario_obra_complemento`).toHaveLength(0);
      throw rollback;
    })).rejects.toBe(rollback);
  });
});
