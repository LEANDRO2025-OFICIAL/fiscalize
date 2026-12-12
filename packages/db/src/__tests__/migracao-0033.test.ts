import { readFileSync } from "node:fs";
import postgres, { type TransactionSql } from "postgres";
import { afterAll, describe, expect, it } from "vitest";

const migracao = readFileSync(new URL("../migrations/0033_portal_transparencia.sql", import.meta.url), "utf8");
const url = process.env.DIRECT_DATABASE_URL;
const admin = url ? postgres(url, { max: 1 }) : null;
afterAll(async () => { await admin?.end(); });

it("migração 0033 é aditiva e mantém as políticas de RLS existentes", () => {
  expect(migracao).toContain("ADD COLUMN IF NOT EXISTS slug_publico");
  expect(migracao).toContain("CREATE UNIQUE INDEX IF NOT EXISTS organizacao_slug_publico_uq");
  expect(migracao).not.toMatch(/DROP\s+(TABLE|COLUMN|POLICY)|DISABLE\s+ROW|GRANT\s+(SELECT|INSERT|UPDATE|DELETE)/i);
  expect(migracao.match(/STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp/g)).toHaveLength(4);
});

async function criarDados(tx: TransactionSql, orgao: string, slug: string | null, cpf = false) {
  const [o] = await tx`insert into organizacao(nome, tipo, cnpj, slug_publico)
    values (${orgao}, 'orgao', ${crypto.randomUUID()}, ${slug}) returning id`;
  const [u] = await tx`insert into usuario(organizacao_id, nome, email, papel)
    values (${o!.id}, 'Fiscal de Teste', ${crypto.randomUUID() + "@teste.invalid"}, 'fiscal') returning id`;
  const [c] = await tx`insert into contrato(organizacao_id, numero, objeto, fornecedor_nome, fornecedor_cnpj,
    valor_global, data_assinatura, data_fim, fiscal_id)
    values (${o!.id}, ${orgao + " CT-1"}, 'Material escolar. CPF 000.111.222-33. Contato teste@teste.invalid.',
      ${cpf ? "Pessoa Física de Teste" : "Fornecedor fictício"}, ${cpf ? "000.111.222-33" : "00.000.000/0000-00"},
      1000, '2090-01-01', '2090-12-31', ${u!.id}) returning id`;
  const [m] = await tx`insert into medicao(organizacao_id, contrato_id, numero, competencia, situacao, valor_liquido)
    values (${o!.id}, ${c!.id}, 1, '2090-02-01', 'aprovada', 75) returning id`;
  const [p] = await tx`insert into pagamento_ordem
    (organizacao_id, contrato_id, medicao_id, categoria, nota_fiscal, exigivel_em, criado_por)
    values (${o!.id}, ${c!.id}, ${m!.id}, 'bens', 'Nota fiscal interna', '2090-02-02', ${u!.id}) returning id`;
  const [a] = await tx`insert into ata_registro_preco(organizacao_id, numero, ano, objeto, fornecedor_nome, fornecedor_cnpj,
    data_assinatura, vigencia_fim, criado_por) values (${o!.id}, ${orgao + " ARP-1"}, 2090, 'Materiais fictícios', 'Fiscal de Teste',
    '00000000000000', '2090-01-01', '2090-04-01', ${u!.id}) returning id`;

  return { org: o!.id, autor: u!.id, contrato: c!.id, pagamento: p!.id, ata: a!.id };
}

describe.skipIf(!url)("migração 0033 no PostgreSQL", () => {
  it("isola a publicação por slug, restringe os campos e trava pagamentos liquidados", { timeout: 30_000 }, async () => {
    const rollback = new Error("rollback");
    await expect(admin!.begin(async (tx) => {
      await tx.unsafe(migracao);
      await tx.unsafe(migracao);
      const slug = `teste-${crypto.randomUUID().slice(0, 20)}`;
      const a = await criarDados(tx, "Órgão A", slug);
      const b = await criarDados(tx, "Órgão B", slug + "-b", true);
      await criarDados(tx, "Órgão desligado", null);
      await criarDados(tx, "Outro órgão desligado", null);

      async function rejeitar(fn: () => PromiseLike<unknown>, code: string, constraint_name?: string) {
        await tx`savepoint recusa`;
        await expect(fn()).rejects.toMatchObject({ code, ...(constraint_name && { constraint_name }) });
        await tx`rollback to savepoint recusa`;
        await tx`release savepoint recusa`;
      }
      await rejeitar(() => tx`update organizacao set slug_publico = ${slug} where id = ${b.org}`, "23505", "organizacao_slug_publico_uq");
      await rejeitar(() => tx`update organizacao set slug_publico = 'DEMO' where id = ${a.org}`, "23514", "organizacao_slug_publico_chk");

      await tx`insert into aditivo(organizacao_id, contrato_id, numero, tipo, objeto, situacao, data_assinatura,
        acrescimo_centavos, supressao_centavos, criado_por_id)
        values (${a.org}, ${a.contrato}, 1, 'valor', 'Proposta interna', 'proposto', null, 1200, 0, ${a.autor}),
        (${a.org}, ${a.contrato}, 2, 'valor', 'Descrição interna', 'formalizado', '2090-02-01', 1500, 0, ${a.autor})`;
      await tx`insert into aditivo(organizacao_id, contrato_id, numero, tipo, objeto, data_assinatura, data_publicacao, vigencia_fim)
        values (${a.org}, ${a.contrato}, 3, 'prorrogacao', 'Termo histórico publicado', '2090-03-01', '2090-03-02', '2091-12-31'),
        (${a.org}, ${a.contrato}, 4, 'prorrogacao', 'Registro histórico sem publicação', '2090-04-01', null, '2092-12-31')`;
      await tx`insert into ata_item(ata_id, numero_item, descricao, unidade, quantidade_registrada,
        valor_unitario_centavos, quantidade_consumida) values (${a.ata}, 1, 'Item fictício', 'un', 10.005, 101, 1.005)`;
      await tx`insert into ata_evento(organizacao_id, ata_id, tipo, prorrogada_ate, motivo, criado_por)
        values (${a.org}, ${a.ata}, 'prorrogacao', '2090-06-01', 'Motivo interno', ${a.autor})`;

      expect(await tx`select has_function_privilege('fiscalize_app', 'public.transparencia_texto(text, uuid)', 'execute') as exec`)
        .toEqual([{ exec: false }]);
      expect(await tx`select count(*)::int as n from pg_proc p
        cross join lateral aclexplode(p.proacl) acl
        where p.proname in ('transparencia_orgao', 'transparencia_contratos', 'transparencia_atas', 'transparencia_pagamentos')
          and acl.grantee = 0 and acl.privilege_type = 'EXECUTE'`).toEqual([{ n: 0 }]);

      await tx`set local role fiscalize_app`;
      expect(await tx`select id from contrato`).toHaveLength(0);
      expect(await tx`select * from public.transparencia_orgao(${slug})`).toEqual([{ nome: "Órgão A" }]);
      const contratos = await tx`select * from public.transparencia_contratos(${slug})`;
      expect(contratos).toHaveLength(1);
      expect(contratos[0]).toMatchObject({
        numero: "Órgão A CT-1", fornecedor: "Fornecedor fictício", cnpj: "00000000000000",
        objeto: "Material escolar. CPF [dado suprimido]. Contato [dado suprimido].",
        vigencia_fim: new Date("2091-12-31T00:00:00Z"),
        aditivos: [
          { numero: 2, tipo: "valor", assinatura: "2090-02-01", vigenciaFim: null, acrescimo: "1500", supressao: "0", valor: null },
          { numero: 3, tipo: "prorrogacao", assinatura: "2090-03-01", vigenciaFim: "2091-12-31", acrescimo: null, supressao: null, valor: "0.00" },
        ],
      });
      expect(Object.keys(contratos[0]!).sort()).toEqual(["aditivos", "cnpj", "fornecedor", "numero", "objeto", "situacao", "valor_global", "vigencia_fim", "vigencia_inicio"]);
      expect(await tx`select numero, cnpj, fornecedor from public.transparencia_contratos(${slug + "-b"})`)
        .toEqual([{ numero: "Órgão B CT-1", cnpj: null, fornecedor: null }]);
      const atas = await tx`select numero, fornecedor, vigencia_fim::text, valor_registrado::numeric(14,2)::text,
        valor_utilizado::numeric(14,2)::text from public.transparencia_atas(${slug})`;
      expect(atas).toEqual([{
        numero: "Órgão A ARP-1", fornecedor: "[dado suprimido]", vigencia_fim: "2090-06-01", valor_registrado: "10.11", valor_utilizado: "1.02",
      }]);
      expect(await tx`select posicao, contrato, valor_liquido, pago_em, justificativa from public.transparencia_pagamentos(${slug})`)
        .toEqual([{ posicao: "1", contrato: "Órgão A CT-1", valor_liquido: "75.00", pago_em: null, justificativa: null }]);

      for (const entrada of [null, "", "orgao-desligado"]) {
        expect(await tx`select
          (select count(*)::int from public.transparencia_orgao(${entrada})) as orgao,
          (select count(*)::int from public.transparencia_contratos(${entrada})) as contratos,
          (select count(*)::int from public.transparencia_atas(${entrada})) as atas,
          (select count(*)::int from public.transparencia_pagamentos(${entrada})) as pagamentos`)
          .toEqual([{ orgao: 0, contratos: 0, atas: 0, pagamentos: 0 }]);
      }

      await tx`select set_config('app.organizacao_id', ${a.org}, true)`;
      const justificativa = "Reposição emergencial com análise de prioridade. Contato exemplo@teste.invalid";
      await tx`update pagamento_ordem set pago_em = '2090-02-03', quebra_ordem = true,
        justificativa_quebra = ${justificativa} where id = ${a.pagamento}`;
      expect(await tx`select posicao, justificativa from public.transparencia_pagamentos(${slug})`)
        .toEqual([{ posicao: null, justificativa: "Reposição emergencial com análise de prioridade. Contato [dado suprimido]" }]);
      for (const atualizar of [
        () => tx`update pagamento_ordem set pago_em = '2090-02-04' where id = ${a.pagamento}`,
        () => tx`update pagamento_ordem set pago_em = null, quebra_ordem = false, justificativa_quebra = null where id = ${a.pagamento}`,
        () => tx`update pagamento_ordem set quebra_ordem = false, justificativa_quebra = null where id = ${a.pagamento}`,
        () => tx`update pagamento_ordem set justificativa_quebra = repeat('b', 40) where id = ${a.pagamento}`,
      ]) await rejeitar(atualizar, "23514", "pagamento_ordem_registrado");
      await tx`update pagamento_ordem set pago_em = pago_em where id = ${a.pagamento}`;

      await tx`insert into ata_evento(organizacao_id, ata_id, tipo, motivo, criado_por, criado_em)
        values (${a.org}, ${a.ata}, 'cancelamento', 'Motivo interno', ${a.autor}, '2090-05-10T12:00:00Z')`;
      expect(await tx`select vigencia_fim::text from public.transparencia_atas(${slug})`).toEqual([{ vigencia_fim: "2090-05-10" }]);
      await tx`update organizacao set slug_publico = null where id = ${a.org}`;
      expect(await tx`select * from public.transparencia_orgao(${slug})`).toHaveLength(0);
      expect(await tx`select * from public.transparencia_contratos(${slug})`).toHaveLength(0);
      expect(await tx`select * from public.transparencia_atas(${slug})`).toHaveLength(0);
      expect(await tx`select * from public.transparencia_pagamentos(${slug})`).toHaveLength(0);
      throw rollback;
    })).rejects.toBe(rollback);
  });
});
