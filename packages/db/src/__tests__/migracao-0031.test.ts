import { readFileSync } from "node:fs";
import postgres, { type TransactionSql } from "postgres";
import { afterAll, describe, expect, it } from "vitest";

const migracao = readFileSync(new URL("../migrations/0031_atas.sql", import.meta.url), "utf8");
const tabelas = ["ata_registro_preco", "ata_item", "ata_consumo"];
const url = process.env.DIRECT_DATABASE_URL;
const admin = url ? postgres(url, { max: 2 }) : null;
afterAll(async () => { await admin?.end(); });

it("migração 0031 é aditiva, protege as três tabelas e debita por gatilho", () => {
  expect(migracao).not.toMatch(/DROP\s+(TABLE|COLUMN)|DELETE\s+FROM/i);
  for (const tabela of tabelas) {
    expect(migracao).toContain(`CREATE TABLE IF NOT EXISTS ${tabela}`);
    expect(migracao).toContain(`ALTER TABLE ${tabela} ENABLE ROW LEVEL SECURITY`);
  }
  expect(migracao).toContain("AFTER INSERT ON ata_consumo");
  expect(migracao).toContain("REVOKE UPDATE, DELETE, TRUNCATE ON ata_registro_preco, ata_item, ata_consumo");
});

async function criarOrgao(tx: TransactionSql) {
  const sufixo = crypto.randomUUID();
  const [org] = await tx`insert into organizacao(nome, tipo, cnpj)
    values ('Órgão fictício', 'orgao', ${sufixo}) returning id`;
  const [u] = await tx`insert into usuario(organizacao_id, nome, email, papel)
    values (${org!.id}, 'Servidor fictício', ${sufixo + "@teste.invalid"}, 'fiscal') returning id`;
  return { id: org!.id as string, autor: u!.id as string };
}

async function criarAta(tx: TransactionSql, org: Awaited<ReturnType<typeof criarOrgao>>) {
  const [a] = await tx`insert into ata_registro_preco(organizacao_id, numero, ano, objeto, fornecedor_nome, fornecedor_cnpj,
    data_assinatura, vigencia_fim, prorrogada_ate, criado_por)
    values (${org.id}, 'AR-01', 2090, 'Objeto fictício', 'Fornecedor fictício', '00000000000000', '2090-01-01', '2090-04-01',
    '2090-06-01', ${org.autor}) returning id`;
  const [i] = await tx`insert into ata_item(ata_id, numero_item, descricao, unidade, quantidade_registrada, valor_unitario_centavos)
    values (${a!.id}, 1, 'Material fictício', 'un', 10, 200) returning id`;
  return { ata: a!.id as string, item: i!.id as string };
}

function consumir(tx: TransactionSql, item: string, autor: string, quantidade: string, contratoId: string | null = null, data = "2090-05-01") {
  return tx`insert into ata_consumo(ata_item_id, quantidade, data, contrato_id, documento, criado_por)
    values (${item}, ${quantidade}, ${data}, ${contratoId}, 'Documento fictício', ${autor}) returning id`;
}

describe.skipIf(!url)("migração 0031 no Postgres local", () => {
  it("reaplica, protege os saldos e impede referências entre organizações", { timeout: 30_000 }, async () => {
    const rollback = new Error("rollback");
    await expect(admin!.begin(async (tx) => {
      await tx.unsafe(migracao);
      await tx`grant insert, update, delete on ata_registro_preco, ata_item, ata_consumo to fiscalize_app`;
      await tx.unsafe(migracao);
      expect(await tx`select relname from pg_class where relname in ${tx(tabelas)} and relrowsecurity`).toHaveLength(3);

      const a = await criarOrgao(tx);
      const b = await criarOrgao(tx);
      const [contratoB] = await tx`insert into contrato(organizacao_id, numero, objeto, fornecedor_nome, fornecedor_cnpj,
        valor_global, data_assinatura, data_fim) values (${b.id}, 'CT-01', 'Objeto fictício', 'Fornecedor fictício',
        '00000000000000', 100, '2090-01-01', '2090-12-31') returning id`;
      // Savepoints explícitos deixam a mesma transação disponível depois das recusas esperadas.
      async function rejeitar(fn: () => PromiseLike<unknown>, code: string, constraint_name?: string) {
        await tx`savepoint recusa`;
        await expect(fn()).rejects.toMatchObject({ code, ...(constraint_name && { constraint_name }) });
        await tx`rollback to savepoint recusa`;
        await tx`release savepoint recusa`;
      }

      await tx`set local role fiscalize_app`;
      await tx`select set_config('app.organizacao_id', ${a.id}, true)`;
      const { ata, item } = await criarAta(tx, a);
      await rejeitar(() => tx`insert into ata_item(ata_id, numero_item, descricao, unidade, quantidade_registrada,
        valor_unitario_centavos, quantidade_consumida) values (${ata}, 2, 'x', 'un', 10, 200, 9)`, "42501");
      await rejeitar(() => tx`update ata_item set quantidade_consumida = 0 where id = ${item}`, "42501");
      await rejeitar(() => consumir(tx, item, a.autor, "NaN"), "23514");
      await rejeitar(() => consumir(tx, item, a.autor, "1", contratoB!.id), "42501");
      await rejeitar(() => consumir(tx, item, b.autor, "1"), "42501");
      await rejeitar(() => consumir(tx, item, a.autor, "1", null, "2090-06-02"), "23514", "ata_consumo_saldo");
      expect(await consumir(tx, item, a.autor, "8")).toHaveLength(1);
      expect(await tx`select quantidade_consumida, data_ultrapassagem from ata_item where id = ${item}`)
        .toEqual([{ quantidade_consumida: "8.0000", data_ultrapassagem: null }]);
      await rejeitar(() => consumir(tx, item, a.autor, "2.0001"), "23514", "ata_consumo_saldo");
      expect(await consumir(tx, item, a.autor, "2")).toHaveLength(1);
      expect(await tx`select quantidade_consumida,
        data_ultrapassagem = (statement_timestamp() at time zone 'America/Sao_Paulo')::date as marco_registrado
        from ata_item where id = ${item}`).toEqual([{ quantidade_consumida: "10.0000", marco_registrado: true }]);
      for (const tabela of tabelas) await rejeitar(() => tx`delete from ${tx(tabela)} where false`, "42501");

      await tx`select set_config('app.organizacao_id', ${b.id}, true)`;
      for (const tabela of tabelas) expect(await tx`select id from ${tx(tabela)}`).toHaveLength(0);
      await rejeitar(() => tx`insert into ata_item(ata_id, numero_item, descricao, unidade, quantidade_registrada, valor_unitario_centavos)
        values (${ata}, 3, 'x', 'un', 10, 200)`, "42501");
      await rejeitar(() => consumir(tx, item, b.autor, "1"), "42501");
      throw rollback;
    })).rejects.toBe(rollback);
  });

  it("duas transações não conseguem debitar o mesmo saldo", { timeout: 30_000 }, async () => {
    const fixture = await admin!.begin(async (tx) => {
      const org = await criarOrgao(tx);
      await tx`select set_config('app.organizacao_id', ${org.id}, true)`;
      return { org, ...await criarAta(tx, org) };
    });
    const { org, ata, item } = fixture;
    try {
      const debitar = () => admin!.begin(async (tx) => {
        await tx`set local role fiscalize_app`;
        await tx`select set_config('app.organizacao_id', ${org.id}, true)`;
        return consumir(tx, item, org.autor, "6");
      });
      const resultados = await Promise.allSettled([debitar(), debitar()]);
      expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(resultados.find((r) => r.status === "rejected")).toMatchObject({
        reason: { code: "23514", constraint_name: "ata_consumo_saldo" },
      });
      expect(await admin!`select quantidade_consumida from ata_item where id = ${item}`).toEqual([{ quantidade_consumida: "6.0000" }]);
      expect(await admin!`select id from ata_consumo where ata_item_id = ${item}`).toHaveLength(1);
    } finally {
      await admin!.begin(async (tx) => {
        await tx`delete from ata_consumo where ata_item_id = ${item}`;
        await tx`delete from ata_item where id = ${item}`;
        await tx`delete from ata_registro_preco where id = ${ata}`;
        await tx`delete from usuario where id = ${org.autor}`;
        await tx`delete from organizacao where id = ${org.id}`;
      });
    }
  });
});
