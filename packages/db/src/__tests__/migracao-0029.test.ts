import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";

const sql0029 = readFileSync(new URL("../migrations/0029_contrato_reajuste.sql", import.meta.url), "utf8");

it("migração 0029 usa coluna e tabela aditivas e habilita RLS", () => {
  expect(sql0029).not.toMatch(/DROP\s+(TABLE|COLUMN)|TRUNCATE|DELETE\s+FROM/i);
  expect(sql0029).toContain("ADD COLUMN IF NOT EXISTS data_base_orcamento");
  expect(sql0029).toContain("CREATE TABLE IF NOT EXISTS contrato_reajuste");
  expect(sql0029).toContain("ALTER TABLE contrato_reajuste ENABLE ROW LEVEL SECURITY");
  expect(sql0029).toContain("GRANT SELECT, INSERT ON contrato_reajuste TO fiscalize_app");
});

const url = process.env.DIRECT_DATABASE_URL;
const admin = url ? postgres(url, { max: 1 }) : null;
afterAll(async () => { await admin?.end(); });

describe.skipIf(!url)("migração 0029 no Postgres local", () => {
  it("reaplica, garante checks, evita duplicação e isola os órgãos", { timeout: 30_000 }, async () => {
    const rollback = new Error("rollback");
    await expect(admin!.begin(async (tx) => {
      await tx.unsafe(sql0029);
      await tx`grant update, delete on contrato_reajuste to fiscalize_app`;
      await tx.unsafe(sql0029);
      expect(await tx`select relrowsecurity from pg_class where relname = 'contrato_reajuste'`)
        .toEqual([{ relrowsecurity: true }]);

      const sufixo = crypto.randomUUID();
      const criarOrgao = async (prefixo: string) => (await tx`insert into organizacao(nome, tipo, cnpj)
        values ('Órgão fictício', 'orgao', ${prefixo + sufixo}) returning id`)[0]!.id as string;
      const orgA = await criarOrgao("a");
      const orgB = await criarOrgao("b");
      const [autor] = await tx`insert into usuario(organizacao_id, nome, email, papel)
        values (${orgA}, 'Fiscal fictício', ${sufixo + "@teste.local"}, 'fiscal') returning id`;
      const [c] = await tx`insert into contrato(organizacao_id, numero, objeto, fornecedor_nome, fornecedor_cnpj,
        valor_global, data_assinatura, data_fim)
        values (${orgA}, ${sufixo}, 'Obra fictícia', 'Fornecedor fictício', ${sufixo},
        1000, '2090-01-01', '2092-12-31') returning id, data_base_orcamento`;
      expect(c!.data_base_orcamento).toBeNull();

      const ins = (org: string, { indice = "IPCA", inicial = "100", situacao = "proposto" } = {}) =>
        tx`insert into contrato_reajuste (
          organizacao_id, contrato_id, indice, data_base, anualidade, indice_inicial, indice_final, percentual,
          valor_anterior_centavos, valor_novo_centavos, saldo_anterior_centavos, saldo_novo_centavos, situacao, criado_por
        ) values (${org}, ${c!.id}, ${indice}, '2089-01-01', '2090-01-01', ${inicial}, 110, 10,
          100000, 110000, 100000, 110000, ${situacao}, ${autor!.id}) returning id`;
      const recusa = async (fn: () => PromiseLike<unknown>, code: string) => {
        await tx`savepoint s`;
        await expect(fn()).rejects.toMatchObject({ code });
        await tx`rollback to savepoint s`;
        await tx`release savepoint s`;
      };

      await tx`set local role fiscalize_app`;
      await tx`select set_config('app.organizacao_id', ${orgA}, true)`;
      expect(await tx`update contrato set data_base_orcamento = '2089-01-01' where id = ${c!.id} returning id`).toHaveLength(1);
      expect(await ins(orgA)).toHaveLength(1);
      await recusa(() => ins(orgA), "23505");
      await recusa(() => ins(orgA, { indice: "inválido" }), "23514");
      await recusa(() => ins(orgA, { inicial: "0" }), "23514");
      await recusa(() => ins(orgA, { situacao: "inválida" }), "23514");
      await recusa(() => tx`update contrato_reajuste set situacao = 'apostilado'`, "42501");
      await recusa(() => tx`delete from contrato_reajuste`, "42501");

      await tx`select set_config('app.organizacao_id', ${orgB}, true)`;
      expect(await tx`select id from contrato_reajuste`).toHaveLength(0);
      expect(await tx`update contrato set data_base_orcamento = '2089-02-01' where id = ${c!.id} returning id`).toHaveLength(0);
      await recusa(() => ins(orgA), "42501");
      await recusa(() => ins(orgB), "42501");
      await tx`select set_config('app.organizacao_id', '', true)`;
      expect(await tx`select id from contrato_reajuste`).toHaveLength(0);
      throw rollback;
    })).rejects.toBe(rollback);
  });
});
