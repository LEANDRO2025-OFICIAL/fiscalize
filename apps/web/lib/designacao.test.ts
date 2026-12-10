import { afterAll, describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import * as schema from "@contratacao/db/schema";
import { exigirFiscalDesignado, fiscalPodeOperar, MSG_NAO_DESIGNADO } from "./designacao";

// Roda só com um Postgres local já migrado: DIRECT_DATABASE_URL=postgres://postgres@localhost:5433/fiscalize.
// Tudo acontece numa transação que termina em ROLLBACK, com a role fiscalize_app (RLS ligado).
const requerer = createRequire(import.meta.url);
const postgres = createRequire(requerer.resolve("@contratacao/db/client"))("postgres") as (url: string, opcoes: object) => { end(): Promise<void> };
const url = process.env.DIRECT_DATABASE_URL;
const conexao = url ? postgres(url, { max: 1, prepare: false }) : null;
const dbLocal = conexao ? drizzle(conexao as never, { schema }) : null;
afterAll(async () => { await conexao?.end(); });

const ROLLBACK = new Error("rollback");

describe.skipIf(!url)("fiscalPodeOperar no Postgres local", () => {
  it("designado, não designado, sem designação e outra organização", { timeout: 30_000 }, async () => {
    await expect(dbLocal!.transaction(async (tx) => {
      const sufixo = crypto.randomUUID();
      const uma = async (q: ReturnType<typeof sql>) => ((await tx.execute(q)) as unknown as Array<{ id: string }>)[0]!.id;
      const orgA = await uma(sql`insert into organizacao(nome, tipo, cnpj) values ('Órgão A (teste designação)', 'orgao', ${"da" + sufixo}) returning id`);
      const orgB = await uma(sql`insert into organizacao(nome, tipo, cnpj) values ('Órgão B (teste designação)', 'orgao', ${"db" + sufixo}) returning id`);
      const usuario = (org: string, n: string) => uma(sql`insert into usuario(organizacao_id, nome, email, papel) values (${org}, ${n}, ${n + sufixo + "@teste.local"}, 'fiscal') returning id`);
      const titular = await usuario(orgA, "titular");
      const membro = await usuario(orgA, "membro");
      const estranho = await usuario(orgA, "estranho");
      const deOutraOrg = await usuario(orgB, "outra");
      const contrato = (org: string, n: string, fiscal: string | null) => uma(sql`insert into contrato(organizacao_id, numero, objeto, fornecedor_nome, fornecedor_cnpj, valor_global, data_assinatura, data_fim, fiscal_id)
        values (${org}, ${n + sufixo}, 'objeto', 'Fornecedor', ${"f" + sufixo}, 1000, '2026-01-01', '2026-12-31', ${fiscal}) returning id`);
      const comFiscal = await contrato(orgA, "F", titular);
      const comEquipe = await contrato(orgA, "E", null);
      const semDesignacao = await contrato(orgA, "S", null);
      const deB = await contrato(orgB, "B", null);
      await tx.execute(sql`insert into contrato_equipe(organizacao_id, contrato_id, funcao, usuario_id, nome) values (${orgA}, ${comEquipe}, 'fiscal_tecnico', ${membro}, 'Membro')`);

      await tx.execute(sql`SET LOCAL ROLE fiscalize_app`);
      await tx.execute(sql`select set_config('app.organizacao_id', ${orgA}, true)`);
      const pode = (u: string, c: string, org = orgA) => fiscalPodeOperar(tx, org, u, c);

      // designado: fiscalId do contrato ou membro da equipe
      expect(await pode(titular, comFiscal)).toBe(true);
      expect(await pode(membro, comEquipe)).toBe(true);
      // não designado: contrato com fiscal ou equipe cadastrados, mas outro usuário
      expect(await pode(estranho, comFiscal)).toBe(false);
      expect(await pode(estranho, comEquipe)).toBe(false);
      expect(await pode(membro, comFiscal)).toBe(false);
      // sem nenhuma designação: regra de transição permite
      expect(await pode(estranho, semDesignacao)).toBe(true);
      expect(await fiscalPodeOperar(tx, orgA, estranho, semDesignacao, true)).toBe(false);
      expect(await fiscalPodeOperar(tx, orgA, membro, comEquipe, true)).toBe(true);
      // outra organização: contrato alheio e usuário alheio nunca passam
      expect(await pode(titular, deB)).toBe(false);
      expect(await pode(estranho, deB)).toBe(false);
      expect(await pode(deOutraOrg, semDesignacao)).toBe(true); // o filtro de usuário não é do helper; o contrato é do órgão
      expect(await pode(titular, comFiscal, orgB)).toBe(false);
      expect(await pode(titular, crypto.randomUUID())).toBe(false);

      // exigirFiscalDesignado: só o papel fiscal é limitado
      const sessao = (papel: string, usuarioId: string) => ({ papel, organizacaoId: orgA, usuarioId });
      const negado = await exigirFiscalDesignado(tx, sessao("fiscal", estranho), comFiscal);
      expect(negado?.status).toBe(403);
      expect(await negado!.json()).toEqual({ erro: MSG_NAO_DESIGNADO });
      expect(await exigirFiscalDesignado(tx, sessao("fiscal", titular), comFiscal)).toBeNull();
      expect(await exigirFiscalDesignado(tx, sessao("administrador", estranho), comFiscal)).toBeNull();
      expect(await exigirFiscalDesignado(tx, sessao("controlador", estranho), comFiscal)).toBeNull();
      expect((await exigirFiscalDesignado(tx, sessao("fiscal", titular), null))?.status).toBe(403);
      throw ROLLBACK;
    })).rejects.toBe(ROLLBACK);
  });
});
