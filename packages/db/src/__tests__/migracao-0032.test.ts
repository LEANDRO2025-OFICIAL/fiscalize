import { readFileSync } from "node:fs";
import postgres, { type TransactionSql } from "postgres";
import { afterAll, describe, expect, it } from "vitest";

const migracao = readFileSync(new URL("../migrations/0032_pagamentos_ata_evento.sql", import.meta.url), "utf8");
const url = process.env.DIRECT_DATABASE_URL;
const admin = url ? postgres(url, { max: 1 }) : null;
afterAll(async () => { await admin?.end(); });

it("migração 0032 é aditiva e restringe a alteração dos registros", () => {
  expect(migracao).not.toMatch(/DROP\s+(TABLE|COLUMN)|DELETE\s+FROM/i);
  expect(migracao).toContain("ADD COLUMN IF NOT EXISTS fonte_recurso");
  for (const tabela of ["pagamento_ordem", "ata_evento"]) {
    expect(migracao).toContain(`CREATE TABLE IF NOT EXISTS ${tabela}`);
    expect(migracao).toContain(`ALTER TABLE ${tabela} ENABLE ROW LEVEL SECURITY`);
    expect(migracao).toContain(`REVOKE UPDATE, DELETE, TRUNCATE ON ${tabela} FROM fiscalize_app`);
  }
});

async function criarOrgao(tx: TransactionSql) {
  const token = crypto.randomUUID();
  const [o] = await tx`insert into organizacao(nome, tipo, cnpj) values ('Órgão fictício', 'orgao', ${token}) returning id`;
  const org = o!.id as string;
  const [u] = await tx`insert into usuario(organizacao_id, nome, email, papel)
    values (${org}, 'Servidor fictício', ${token + "@teste.invalid"}, 'administrador') returning id`;
  const [c] = await tx`insert into contrato(organizacao_id, numero, objeto, fornecedor_nome, fornecedor_cnpj, valor_global, data_assinatura, data_fim)
    values (${org}, 'CT-01', 'Aquisição fictícia', 'Fornecedor fictício', '00000000000000', 100, '2090-01-01', '2090-12-31') returning id`;
  const [m] = await tx`insert into medicao(organizacao_id, contrato_id, numero, competencia, situacao)
    values (${org}, ${c!.id}, 1, '2090-01-01', 'aprovada') returning id`;
  return { org, autor: u!.id as string, contrato: c!.id as string, medicao: m!.id as string };
}

describe.skipIf(!url)("migração 0032 no PostgreSQL", () => {
  it("reaplica, isola os órgãos e usa eventos para validar vigência e débitos", { timeout: 30_000 }, async () => {
    const rollback = new Error("rollback");
    await expect(admin!.begin(async (tx) => {
      await tx.unsafe(migracao);
      await tx`grant update, delete on ata_evento, pagamento_ordem to fiscalize_app`;
      await tx.unsafe(migracao);
      const a = await criarOrgao(tx);
      const b = await criarOrgao(tx);
      const [ata] = await tx`insert into ata_registro_preco(organizacao_id, numero, ano, objeto, fornecedor_nome, fornecedor_cnpj,
        data_assinatura, vigencia_fim, criado_por) values (${a.org}, 'ARP-01', 2090, 'Objeto fictício', 'Fornecedor fictício',
        '00000000000000', '2090-01-01', '2090-04-01', ${a.autor}) returning id`;
      const [item] = await tx`insert into ata_item(ata_id, numero_item, descricao, unidade, quantidade_registrada, valor_unitario_centavos)
        values (${ata!.id}, 1, 'Item fictício', 'un', 10, 100) returning id`;

      async function rejeitar(fn: () => PromiseLike<unknown>, code: string, constraint_name?: string) {
        await tx`savepoint recusa`;
        await expect(fn()).rejects.toMatchObject({ code, ...(constraint_name && { constraint_name }) });
        await tx`rollback to savepoint recusa`;
        await tx`release savepoint recusa`;
      }
      const pagamento = (contratoId: string, medicaoId: string) => tx`insert into pagamento_ordem
        (organizacao_id, contrato_id, medicao_id, fonte_recurso, categoria, nota_fiscal, exigivel_em, criado_por)
        values (${a.org}, ${contratoId}, ${medicaoId}, null, 'bens', '001', '2090-01-01', ${a.autor}) returning id`;
      const evento = (tipo: string, fim: string | null, motivo = "Justificativa fictícia") => tx`insert into ata_evento
        (organizacao_id, ata_id, tipo, prorrogada_ate, motivo, criado_por)
        values (${a.org}, ${ata!.id}, ${tipo}, ${fim}, ${motivo}, ${a.autor}) returning id`;
      const consumir = () => tx`insert into ata_consumo(ata_item_id, quantidade, data, documento, criado_por)
        values (${item!.id}, 1, '2090-05-01', 'Documento fictício', ${a.autor}) returning id`;

      await tx`set local role fiscalize_app`;
      await tx`select set_config('app.organizacao_id', ${a.org}, true)`;
      await rejeitar(() => pagamento(b.contrato, b.medicao), "42501");
      await rejeitar(() => pagamento(a.contrato, b.medicao), "42501");
      expect(await pagamento(a.contrato, a.medicao)).toHaveLength(1);
      await rejeitar(() => pagamento(a.contrato, a.medicao), "23505");
      await rejeitar(() => tx`update pagamento_ordem set pago_em = '2090-02-01', quebra_ordem = true, justificativa_quebra = null`,
        "23514", "pagamento_ordem_justificativa");
      await rejeitar(() => tx`update pagamento_ordem set pago_em = '2090-02-01', quebra_ordem = true, justificativa_quebra = '   curta   '`,
        "23514", "pagamento_ordem_justificativa");
      await tx`update pagamento_ordem set pago_em = '2090-02-01', quebra_ordem = true, justificativa_quebra = repeat('m', 30)`;
      await rejeitar(() => tx`update pagamento_ordem set exigivel_em = now()`, "42501");
      await rejeitar(() => tx`delete from pagamento_ordem where false`, "42501");
      await rejeitar(() => consumir(), "23514", "ata_consumo_saldo");
      await rejeitar(() => evento("prorrogacao", "2090-06-01", "   "), "23514");
      expect(await evento("prorrogacao", "2090-06-01")).toHaveLength(1);
      await rejeitar(() => evento("prorrogacao", "2090-05-01"), "23514", "ata_evento_vigencia");
      expect(await consumir()).toHaveLength(1);
      expect(await evento("cancelamento", null)).toHaveLength(1);
      await rejeitar(() => evento("cancelamento", null), "23514", "ata_evento_vigencia");
      await rejeitar(() => consumir(), "23514", "ata_consumo_saldo");
      await rejeitar(() => tx`update ata_evento set motivo = 'Outro'`, "42501");
      await rejeitar(() => tx`delete from ata_evento where false`, "42501");

      await tx`select set_config('app.organizacao_id', ${b.org}, true)`;
      expect(await tx`select id from pagamento_ordem`).toHaveLength(0);
      expect(await tx`select id from ata_evento`).toHaveLength(0);
      await rejeitar(() => pagamento(a.contrato, a.medicao), "42501");
      await rejeitar(() => evento("prorrogacao", "2090-07-01"), "23514", "ata_evento_vigencia");
      throw rollback;
    })).rejects.toBe(rollback);
  });
});
