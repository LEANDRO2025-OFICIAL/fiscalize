import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";

const migracao = readFileSync(new URL("../migrations/0030_aditivo.sql", import.meta.url), "utf8");

it("a migração estende a tabela existente e restringe as operações do app", () => {
  expect(migracao).not.toMatch(/DROP\s+(TABLE|COLUMN)|CREATE\s+TABLE/i);
  expect(migracao).toContain("ADD COLUMN IF NOT EXISTS acrescimo_centavos");
  expect(migracao).toContain("ALTER TABLE aditivo ENABLE ROW LEVEL SECURITY");
  expect(migracao).toContain("REVOKE UPDATE, DELETE ON aditivo FROM fiscalize_app");
});

const url = process.env.DIRECT_DATABASE_URL;
const admin = url ? postgres(url, { max: 1 }) : null;
afterAll(async () => { await admin?.end(); });

describe.skipIf(!url)("migração 0030 no Postgres local", () => {
  it("reaplica, preserva legados e verifica checks, numeração, formalização e RLS", { timeout: 30_000 }, async () => {
    const rollback = new Error("rollback");
    await expect(admin!.begin(async (tx) => {
      await tx.unsafe(migracao);
      await tx`grant update, delete on aditivo to fiscalize_app`;
      await tx.unsafe(migracao);

      const sufixo = crypto.randomUUID();
      const orgao = async (prefixo: string) => (await tx`insert into organizacao(nome, tipo, cnpj)
        values ('Órgão fictício', 'orgao', ${prefixo + sufixo}) returning id`)[0]!.id as string;
      const orgA = await orgao("a");
      const orgB = await orgao("b");
      const [autor] = await tx`insert into usuario(organizacao_id, nome, email, papel)
        values (${orgA}, 'Fiscal fictício', ${sufixo + "@teste.local"}, 'fiscal') returning id`;
      const novoContrato = async (org: string, numero: string) => (await tx`insert into contrato(organizacao_id, numero, objeto,
        fornecedor_nome, fornecedor_cnpj, valor_global, data_assinatura, data_fim)
        values (${org}, ${numero}, 'Obra fictícia', 'Fornecedor fictício', ${sufixo}, 1000, '2090-01-01', '2092-12-31') returning id`)[0]!.id as string;
      const c = await novoContrato(orgA, sufixo);
      const outro = await novoContrato(orgA, sufixo + "2");
      await tx`insert into aditivo(organizacao_id, contrato_id, numero, tipo, objeto, valor, data_assinatura)
        values (${orgA}, ${c}, 1, 'reducao', 'Histórico', 20, '2090-01-01')`;
      // Uma linha inconsistente legada deve ficar invisível mesmo para o órgão gravado nela.
      await tx`insert into aditivo(organizacao_id, contrato_id, numero, tipo, objeto, data_assinatura)
        values (${orgB}, ${c}, 1, 'outro', 'Histórico inconsistente', '2090-01-01')`;

      const ins = (org: string, {
        contratoId = c, numero = 2, tipo = "prazo_e_valor", situacao = "proposto", data = null as string | null,
        acrescimo = 30_000, proposta = null as string | null,
      } = {}) => tx`insert into aditivo (
        organizacao_id, contrato_id, numero, tipo, objeto, data_assinatura, vigencia_fim, criado_por_id,
        situacao, acrescimo_centavos, supressao_centavos, proposta_id
      ) values (
        ${org}, ${contratoId}, ${numero}, ${tipo}, 'Justificativa fictícia', ${data}, '2093-12-31', ${autor!.id},
        ${situacao}, ${acrescimo}, 5000, ${proposta}
      ) returning id`;
      const recusa = async (fn: () => PromiseLike<unknown>, code: string) => {
        await tx`savepoint s`;
        await expect(fn()).rejects.toMatchObject({ code });
        await tx`rollback to savepoint s`;
        await tx`release savepoint s`;
      };

      await tx`set local role fiscalize_app`;
      await tx`select set_config('app.organizacao_id', ${orgA}, true)`;
      expect(await tx`select tipo, situacao from aditivo where contrato_id = ${c}`).toEqual([{ tipo: "reducao", situacao: null }]);
      const [proposta] = await ins(orgA);
      await recusa(() => ins(orgA), "23505");
      await recusa(() => ins(orgA, { numero: 3, acrescimo: -1 }), "23514");
      await recusa(() => ins(orgA, { numero: 3, tipo: "prazo" }), "23514");
      await recusa(() => ins(orgA, { numero: 3, situacao: "formalizado" }), "23514");
      await recusa(() => ins(orgA, { numero: 3, situacao: "inválido" }), "23514");
      const formalizar = { situacao: "formalizado", data: "2090-02-01", proposta: proposta!.id as string };
      await recusa(() => ins(orgA, { ...formalizar, contratoId: outro }), "23503");
      expect(await ins(orgA, formalizar)).toHaveLength(1);
      await recusa(() => ins(orgA, formalizar), "23505");
      await recusa(() => tx`update aditivo set situacao = 'formalizado'`, "42501");
      await recusa(() => tx`delete from aditivo`, "42501");

      await tx`select set_config('app.organizacao_id', ${orgB}, true)`;
      expect(await tx`select id from aditivo where contrato_id = ${c}`).toHaveLength(0);
      await recusa(() => ins(orgA), "42501");
      await recusa(() => ins(orgB), "42501");
      await tx`select set_config('app.organizacao_id', '', true)`;
      expect(await tx`select id from aditivo`).toHaveLength(0);
      throw rollback;
    })).rejects.toBe(rollback);
  });
});
