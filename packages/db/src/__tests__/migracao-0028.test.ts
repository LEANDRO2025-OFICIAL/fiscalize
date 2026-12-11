import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";
import { readFileSync } from "node:fs";

const sql0028 = readFileSync(new URL("../migrations/0028_diario_fotos.sql", import.meta.url), "utf8");

describe("migração 0028 (texto)", () => {
  it("adiciona vínculos opcionais e limita as posições sem remover dados", () => {
    expect(sql0028).not.toMatch(/DROP\s+(TABLE|COLUMN|POLICY)|TRUNCATE|DELETE\s+FROM/i);
    expect(sql0028).toContain("ADD COLUMN IF NOT EXISTS diario_obra_id uuid REFERENCES diario_obra(id)");
    expect(sql0028).toContain("ADD COLUMN IF NOT EXISTS diario_complemento_id uuid REFERENCES diario_obra_complemento(id)");
    expect(sql0028).toContain("CREATE UNIQUE INDEX IF NOT EXISTS evidencia_diario_foto_posicao_idx");
  });
});

const url = process.env.DIRECT_DATABASE_URL;
const admin = url ? postgres(url, { max: 1 }) : null;
afterAll(async () => { await admin?.end(); });

describe.skipIf(!url)("migração 0028 no Postgres local", () => {
  it("reaplica, preserva evidências comuns e protege vínculo, limite e prazo", { timeout: 30_000 }, async () => {
    const rollback = new Error("rollback");
    await expect(admin!.begin(async (tx) => {
      await tx.unsafe(sql0028);
      await tx.unsafe(sql0028);
      const [rls] = await tx`select relrowsecurity from pg_class where relname = 'evidencia'`;
      expect(rls?.relrowsecurity).toBe(true);

      const sufixo = crypto.randomUUID();
      const orgao = async (prefixo: string) => (await tx`insert into organizacao(nome, tipo, cnpj)
        values ('Órgão fictício', 'orgao', ${prefixo + sufixo}) returning id`)[0]!.id as string;
      const orgA = await orgao("a");
      const orgB = await orgao("b");
      const [autor] = await tx`insert into usuario(organizacao_id, nome, email, papel)
        values (${orgA}, 'Fiscal fictício', ${sufixo + "@teste.local"}, 'fiscal') returning id`;
      const contrato = async (prefixo: string) => (await tx`insert into contrato(organizacao_id, numero, objeto,
        fornecedor_nome, fornecedor_cnpj, valor_global, data_assinatura, data_fim, categoria)
        values (${orgA}, ${prefixo + sufixo}, 'Obra fictícia', 'Fornecedor fictício', ${sufixo},
        1000, '2090-01-01', '2090-12-31', 'engenharia') returning id`)[0]!.id as string;
      const contratoId = await contrato("a");
      const outroContrato = await contrato("b");
      const diario = async (data: string) => (await tx`insert into diario_obra
        (organizacao_id, contrato_id, data, clima, efetivo_proprio, efetivo_terceiros, servicos_executados, autor_id)
        values (${orgA}, ${contratoId}, ${data}, 'bom', 1, 0, 'Montagem', ${autor!.id}) returning id`)[0]!.id as string;
      const recente = await diario("2090-01-01");
      const antigo = await diario("2090-01-02");
      await tx`update diario_obra set criado_em = clock_timestamp() - interval '48 hours' where id = ${antigo}`;
      const [complemento] = await tx`insert into diario_obra_complemento (organizacao_id, diario_id, texto, autor_id)
        values (${orgA}, ${antigo}, 'Complemento', ${autor!.id}) returning id`;

      const ins = (diarioId: string | null, posicao: number | null, {
        org = orgA, contrato = contratoId, complementoId = null as string | null, mime = "image/webp",
      } = {}) => tx`insert into evidencia (organizacao_id, contrato_id, enviado_por_id, tipo, nome_arquivo, mime,
        chave_s3, sha256, tamanho_bytes, diario_obra_id, diario_foto_posicao, diario_complemento_id)
        values (${org}, ${contrato}, ${autor!.id}, 'foto', 'foto.webp', ${mime}, 'chave', 'hash', 1,
          ${diarioId}, ${posicao}, ${complementoId}) returning id`;
      const recusa = async (fn: () => PromiseLike<unknown>, codigo: string) => {
        await tx`savepoint s`;
        await expect(fn()).rejects.toMatchObject({ code: codigo });
        await tx`rollback to savepoint s`;
        await tx`release savepoint s`;
      };

      await tx`set local role fiscalize_app`;
      await tx`select set_config('app.organizacao_id', ${orgA}, true)`;
      expect(await tx`select criado_em from diario_obra where id = ${recente} for no key update`).toHaveLength(1);
      const [comum] = await ins(null, null);
      expect(await tx`update evidencia set observacao = 'Nota' where id = ${comum!.id} returning id`).toHaveLength(1);
      expect(await tx`delete from evidencia where id = ${comum!.id} returning id`).toHaveLength(1);
      for (const posicao of [1, 2, 3, 4, 5]) expect(await ins(recente, posicao)).toHaveLength(1);
      await recusa(() => ins(recente, 5), "23505");
      await recusa(() => ins(recente, 6), "23514");
      await recusa(() => ins(recente, null), "23514");
      await recusa(() => ins(recente, 1, { contrato: outroContrato }), "23514");
      await recusa(() => ins(recente, 1, { complementoId: complemento!.id as string }), "23514");
      await recusa(() => ins(recente, 1, { mime: "application/pdf" }), "23514");
      expect(await ins(antigo, 1)).toHaveLength(0);
      expect(await ins(antigo, 1, { complementoId: complemento!.id as string })).toHaveLength(1);
      await recusa(() => tx`update evidencia set diario_obra_id = null where diario_obra_id = ${antigo}`, "23514");
      await recusa(() => tx`delete from evidencia where diario_obra_id = ${antigo}`, "23514");

      await tx`select set_config('app.organizacao_id', ${orgB}, true)`;
      expect(await tx`select id from evidencia`).toHaveLength(0);
      await recusa(() => ins(recente, 1, { org: orgB }), "23514");
      await recusa(() => ins(recente, 1), "23514");
      await tx`select set_config('app.organizacao_id', '', true)`;
      expect(await tx`select id from evidencia`).toHaveLength(0);
      throw rollback;
    })).rejects.toBe(rollback);
  });
});
