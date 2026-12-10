import { createRequire } from "node:module";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hojeISO } from "@contratacao/domain";

const urlDona = process.env.DIRECT_DATABASE_URL;
const requerer = createRequire(import.meta.url);
type Conexao = ((sql: TemplateStringsArray, ...valores: unknown[]) => Promise<{ id: string }[]>) & { end(): Promise<void> };
const postgres: (url: string, opcoes: object) => Conexao = createRequire(requerer.resolve("@contratacao/db/client"))("postgres");

const sessao = { usuarioId: "", organizacaoId: "", papel: "controlador" };
vi.mock("@/lib/sessao", () => ({ getSessao: async () => sessao }));

describe.skipIf(!urlDona)("CSV de fornecedores no banco", () => {
  const dona = postgres(urlDona ?? "postgres://x", { max: 1, onnotice: () => {} });
  let exportar: typeof import("./route").GET;
  let fecharPool: (() => Promise<void>) | undefined;

  beforeAll(async () => {
    process.env.DATABASE_URL ||= urlDona;
    const sufixo = crypto.randomUUID();
    const [org, outro] = await dona`insert into organizacao (nome, tipo, cnpj)
      values ('Órgão Fictício', 'orgao', ${"a" + sufixo}), ('Outro Órgão Fictício', 'orgao', ${"b" + sufixo}) returning id`;
    sessao.organizacaoId = org!.id;
    const [usuario] = await dona`insert into usuario (organizacao_id, nome, email, papel)
      values (${org!.id}, 'Controlador Fictício', ${sufixo + "@exemplo.invalid"}, 'controlador') returning id`;
    sessao.usuarioId = usuario!.id;

    const [a, b] = await dona`insert into contrato
      (organizacao_id, numero, objeto, fornecedor_nome, fornecedor_cnpj, valor_global, data_assinatura, data_fim, situacao)
      values
        (${org!.id}, 'A', 'Serviço A', '=Pessoa Fictícia 000.000.000-00', '000.000.000-00', 100, '2026-01-01', '2027-01-01', 'vigente'),
        (${org!.id}, 'B', 'Serviço B', '=Pessoa Fictícia 000.000.000-00', '00000000000', 200, '2026-12-31', '2027-12-31', 'vigente'),
        (${org!.id}, 'C', 'Serviço C', 'Empresa Fictícia', '00.000.000/0000-00', 50, '2026-06-01', '2027-06-01', 'vigente'),
        (${org!.id}, 'D', 'Serviço D', 'Contrato suspenso', '00000000000000', 900, '2026-01-01', '2027-01-01', 'suspenso'),
        (${org!.id}, 'E', 'Serviço E', 'Contrato de outro ano', '00000000000000', 800, '2027-01-01', '2028-01-01', 'vigente'),
        (${outro!.id}, 'F', 'Serviço F', 'Fornecedor de outro órgão', '00000000000', 1000, '2026-01-01', '2027-01-01', 'vigente')
      returning id`;
    const [m1, m2] = await dona`insert into medicao (organizacao_id, contrato_id, numero, competencia, valor_glosa)
      values (${org!.id}, ${a!.id}, 1, '2026-01-01', 10.10), (${org!.id}, ${b!.id}, 1, '2026-01-01', 9.95) returning id`;
    const faixas = JSON.stringify([{ ate_percentual_atendido: 80, fator: 0.5 }, { ate_percentual_atendido: 100, fator: 1 }]);
    const [i1, i2] = await dona`insert into contrato_indicador (organizacao_id, contrato_id, nome, meta, peso, faixas)
      values (${org!.id}, ${a!.id}, 'Qualidade', 'Meta', 3, ${faixas}::text::jsonb),
        (${org!.id}, ${b!.id}, 'Prazo', 'Meta', 2, ${faixas}::text::jsonb) returning id`;
    await dona`insert into medicao_indicador (organizacao_id, medicao_id, indicador_id, percentual_atendido)
      values (${org!.id}, ${m1!.id}, ${i1!.id}, 80), (${org!.id}, ${m2!.id}, ${i2!.id}, 100)`;

    await dona`insert into ocorrencia (organizacao_id, contrato_id, tipo, gravidade, descricao, status)
      values (${org!.id}, ${a!.id}, 'Execução', 'baixa', 'Teste', 'aberta'),
        (${org!.id}, ${a!.id}, 'Execução', 'baixa', 'Teste', 'resolvida')`;
    await dona`insert into penalidade (organizacao_id, contrato_id, tipo, justificativa, situacao)
      values (${org!.id}, ${a!.id}, '=Advertência', 'Teste', 'aprovada'),
        (${org!.id}, ${a!.id}, 'Multa', 'Teste', 'cancelada')`;
    const hoje = hojeISO();
    await dona`insert into obrigacao (organizacao_id, contrato_id, tipo, descricao, data_limite, prazo_dias, criado_em)
      values (${org!.id}, ${a!.id}, 'entrega', 'Data explícita', ${hoje}::date - 3, null, now()),
        (${org!.id}, ${b!.id}, 'entrega', 'Prazo em dias', null, 2, (${hoje}::date - 7)::timestamp at time zone 'UTC'),
        (${org!.id}, ${b!.id}, 'entrega', 'Vence hoje', ${hoje}::date, null, now()),
        (${org!.id}, ${b!.id}, 'entrega', 'Sem prazo', null, null, now())`;

    ({ GET: exportar } = await import("./route"));
    const { pool } = await import("@contratacao/db/client");
    fecharPool = () => pool.end();
  });

  afterAll(async () => {
    await fecharPool?.();
    await dona.end();
  });

  it("exporta só o recorte do órgão com ordenação, CPF mascarado e fórmulas neutralizadas", async () => {
    const req = new Request("http://localhost/api/exportar/fornecedores?ano=2026&situacao=vigente&ordem=valor&direcao=asc");
    const res = await exportar(req, { params: Promise.resolve({ lista: "fornecedores" }) });
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/csv");
    const linhas = (await res.text()).trimEnd().split("\r\n");
    expect(linhas).toHaveLength(3);
    expect(linhas[1]).toBe("Empresa Fictícia;00.000.000/0000-00;1;50;;0;0;;");
    expect(linhas[2]).toBe("'=Pessoa Fictícia ***.***.***-**;***.***.***-**;2;300;70;20,05;2;'=Advertência: 1;4");
  });
});
