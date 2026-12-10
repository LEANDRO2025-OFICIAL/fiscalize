import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";
import { CAMPOS_ETP, CAMPOS_TR, INCISOS_JUSTIFICAVEIS, campoJustificativa } from "./fase-preparatoria";
import { LICITACAO_JA_TEM_CONTRATO } from "./contrato-da-licitacao";
import { erroDoBanco, VIOLACAO_CHAVE_ESTRANGEIRA, VIOLACAO_UNICIDADE } from "./erro-banco";

// Integração do elo licitação → contrato com o banco migrado (DIRECT_DATABASE_URL). Sem a variável, é
// ignorado. Dados fictícios: Prefeitura Exemplo e fornecedores de exemplo (CNPJ inexistente).
const urlDona = process.env.DIRECT_DATABASE_URL;

type Linha = Record<string, any>;
type ConexaoDona = ((texto: TemplateStringsArray, ...valores: unknown[]) => Promise<Linha[]>) & { end(): Promise<void> };
const requerer = createRequire(import.meta.url);
const postgres: (url: string, opcoes: object) => ConexaoDona = createRequire(requerer.resolve("@contratacao/db/client"))("postgres");

const sessao = { usuarioId: "", organizacaoId: "", papel: "controlador", nome: "Controlador Exemplo" };
vi.mock("@/lib/sessao", () => ({ getSessao: async () => sessao }));

describe.skipIf(!urlDona)("contrato da licitação: rotas no banco", () => {
  const dona = postgres(urlDona ?? "postgres://x", { max: 1, onnotice: () => {} });
  const ORIGEM = "http://localhost:3000";
  const cabecalhos = { origin: ORIGEM, host: "localhost:3000" };
  const CNPJ_VENCEDOR = "99999999000199";
  let criarContrato: (request: Request) => Promise<Response>;
  let fasePreparatoria: (request: Request) => Promise<Response>;
  let excluirLicitacao: (request: Request, contexto: { params: Promise<{ id: string }> }) => Promise<Response>;
  let fecharPool: () => Promise<void>;
  let item = "";
  let exercicio = "";
  let outraLicitacao = "";
  // comTr: homologada, com processo e TR; semProcesso: homologada, sem processo; aberta: ainda em disputa.
  const lic = { comTr: "", semProcesso: "", aberta: "" };
  let processo = "";
  let lanceVencedor = "";

  beforeAll(async () => {
    process.env.DATABASE_URL ||= urlDona;
    const sufixo = crypto.randomUUID();
    const [org] = await dona`insert into organizacao(nome, tipo, cnpj) values ('Prefeitura Exemplo (teste contrato da licitação)', 'orgao', ${"c" + sufixo}) returning id`;
    sessao.organizacaoId = org!.id;
    const [ator] = await dona`insert into usuario(organizacao_id, nome, email, papel) values (${org!.id}, 'Controlador Exemplo', ${`controle-${sufixo}@exemplo.invalid`}, 'controlador') returning id`;
    sessao.usuarioId = ator!.id;
    const [ex] = await dona`insert into exercicios(orgao_id, ano) values (${org!.id}, 2027) returning id`;
    exercicio = ex!.id;
    const [plano] = await dona`insert into planos_contratacao(orgao_id, exercicio_id, origem) values (${org!.id}, ${exercicio}, 'manual') returning id`;
    [{ id: item }] = await dona`insert into itens_plano(orgao_id, plano_id, objeto) values (${org!.id}, ${plano!.id}, 'Mobiliário escolar da Prefeitura Exemplo') returning id` as [Linha];
    const ids = (await dona`insert into licitacao(organizacao_id, numero, objeto, modalidade, situacao, data_abertura, data_encerramento) values
      (${org!.id}, 'PE 011/2027', 'Mobiliário escolar da Prefeitura Exemplo', 'pregao', 'aberta', '2027-03-01', '2027-03-15'),
      (${org!.id}, 'PE 012/2027', 'Material de expediente da Prefeitura Exemplo', 'pregao', 'homologada', '2027-03-01', '2027-03-15'),
      (${org!.id}, 'PE 013/2027', 'Serviço de limpeza da Prefeitura Exemplo', 'pregao', 'aberta', '2027-03-01', '2027-03-15') returning id`).map((l) => l.id);
    [lic.comTr, lic.semProcesso, lic.aberta] = ids as [string, string, string];
    await dona`insert into lance(organizacao_id, licitacao_id, fornecedor_cnpj, fornecedor_nome, valor, situacao) values
      (${org!.id}, ${lic.comTr}, '88888888000188', 'Fornecedor Exemplo Dois', 70000.00, 'desclassificado')`;
    [{ id: lanceVencedor }] = await dona`insert into lance(organizacao_id, licitacao_id, fornecedor_cnpj, fornecedor_nome, valor, situacao) values
      (${org!.id}, ${lic.comTr}, ${CNPJ_VENCEDOR}, 'Fornecedor Exemplo Um', 81500.00, 'vencedor') returning id` as [Linha];

    // Outro órgão, para provar que o vínculo não cruza órgãos.
    const [outro] = await dona`insert into organizacao(nome, tipo, cnpj) values ('Câmara Exemplo (teste contrato da licitação)', 'orgao', ${"d" + sufixo}) returning id`;
    [{ id: outraLicitacao }] = await dona`insert into licitacao(organizacao_id, numero, objeto, modalidade, situacao, data_abertura, data_encerramento) values
      (${outro!.id}, 'PE 001/2027', 'Objeto de outro órgão', 'pregao', 'homologada', '2027-03-01', '2027-03-15') returning id` as [Linha];

    ({ POST: criarContrato } = await import("../app/api/contratos/route"));
    ({ POST: fasePreparatoria } = await import("../app/api/fase-preparatoria/route"));
    ({ DELETE: excluirLicitacao } = await import("../app/api/licitacoes/[id]/route"));
    const { pool } = await import("@contratacao/db/client");
    fecharPool = () => pool.end();
  }, 30_000);

  afterAll(async () => {
    await fecharPool?.();
    await dona.end();
  });

  async function acao(nome: string, campos: Record<string, string | string[]> = {}) {
    const form = new FormData();
    form.set("acao", nome);
    for (const [campo, valor] of Object.entries(campos)) for (const v of [valor].flat()) form.append(campo, v);
    const resposta = await fasePreparatoria(new Request(`${ORIGEM}/api/fase-preparatoria`, { method: "POST", body: form, headers: cabecalhos }));
    return { status: resposta.status, corpo: (await resposta.json()) as { id?: string; erro?: string } };
  }
  async function gerar(corpo: Record<string, unknown>) {
    const resposta = await criarContrato(new Request(`${ORIGEM}/api/contratos`, {
      method: "POST", headers: { ...cabecalhos, "content-type": "application/json" },
      body: JSON.stringify({ objeto: "Mobiliário escolar da Prefeitura Exemplo", categoria: "bens", fornecedorNome: "Fornecedor Exemplo Um", fornecedorCnpj: CNPJ_VENCEDOR, valorGlobal: 81500, dataAssinatura: "2027-04-01", dataFim: "2028-04-01", ...corpo }),
    }));
    return { status: resposta.status, corpo: (await resposta.json()) as { id?: string; erro?: string; obrigacoes?: number } };
  }
  const contratosDa = (licitacaoId: string) => dona`select * from contrato where licitacao_id = ${licitacaoId}`;
  const payload = (evento: Linha) => (typeof evento.payload === "string" ? JSON.parse(evento.payload) : evento.payload);

  it("prepara o processo: DFD, pesquisa de preços, ETP e TR concluídos, vinculado à licitação", { timeout: 30_000 }, async () => {
    processo = (await acao("criar_processo", { itemId: item })).corpo.id!;
    expect((await acao("salvar_dfd", {
      processoId: processo, unidadeRequisitante: "Secretaria de Educação da Prefeitura Exemplo", responsavel: "Responsável Exemplo",
      descricaoNecessidade: "Reposição de mobiliário das escolas.", justificativa: "Levantamento interno fictício.", dataPrevista: "2027-03-01", prioridade: "alta",
      itemDescricao: ["Conjunto aluno"], itemQuantidade: ["200"], itemUnidade: ["conjunto"], itemValor: [""],
    })).status).toBe(200);
    for (const valor of ["400,00", "410,00", "420,00"]) {
      expect((await acao("registrar_cotacao", { processoId: processo, itemIndice: "0", fonte: `Fonte Exemplo ${valor}`, tipo: "painel_precos", valor, data: "2026-11-01" })).status).toBe(200);
    }
    const etp = { ...Object.fromEntries(CAMPOS_ETP.filter((c) => "obrigatorio" in c).map((c) => [c.nome, "Texto de exemplo."])), ...Object.fromEntries(INCISOS_JUSTIFICAVEIS.map((i) => [campoJustificativa(i), "Não se aplica ao objeto."])) };
    expect((await acao("gerar_etp", { processoId: processo, ...etp })).status).toBe(200);
    const tr = {
      ...Object.fromEntries(CAMPOS_TR.map((c) => [c.nome, "Texto de exemplo."])),
      prazoVigencia: "12 meses", prorrogacao: "Não se aplica: fornecimento de entrega única.",
      modeloGestao: "Fiscal designado acompanha as entregas e registra ocorrências.", medicaoPagamento: "Pagamento em até 30 dias após o recebimento definitivo.",
    };
    expect((await acao("gerar_tr", { processoId: processo, ...tr })).status).toBe(200);
    expect((await acao("vincular_licitacao", { processoId: processo, licitacaoId: lic.comTr })).status).toBe(200);
  });

  it("licitação não homologada, papel sem permissão e licitação de outro órgão não geram contrato", { timeout: 30_000 }, async () => {
    const cedo = await gerar({ numero: "CT-2027-900", licitacaoId: lic.comTr });
    expect(cedo.status).toBe(409);
    expect(cedo.corpo.erro).toContain("homologada");
    await dona`update licitacao set situacao = 'homologada' where id = ${lic.comTr}`;

    // O fiscal cadastra contrato manual, mas não gera o contrato da licitação.
    sessao.papel = "fiscal";
    expect((await gerar({ numero: "CT-2027-900", licitacaoId: lic.comTr })).status).toBe(403);
    sessao.papel = "controlador";

    expect((await gerar({ numero: "CT-2027-900", licitacaoId: outraLicitacao })).status).toBe(404);
    expect((await gerar({ numero: "CT-2027-900", licitacaoId: "não-é-uuid" })).status).toBe(422);
    // Sem cabeçalho de origem a escrita é recusada antes de tudo.
    const semOrigem = await criarContrato(new Request(`${ORIGEM}/api/contratos`, { method: "POST", body: JSON.stringify({ licitacaoId: lic.comTr }) }));
    expect(semOrigem.status).toBe(403);
    expect(await contratosDa(lic.comTr)).toHaveLength(0);
    expect(await dona`select 1 from contrato where organizacao_id = ${sessao.organizacaoId}`).toHaveLength(0);
  });

  it("gera o contrato com vínculos, obrigações das alíneas f e g do TR e eventos na mesma transação", { timeout: 30_000 }, async () => {
    const r = await gerar({ numero: "CT-2027-001", licitacaoId: lic.comTr });
    expect(r).toMatchObject({ status: 201, corpo: { obrigacoes: 2 } });
    const [c] = await contratosDa(lic.comTr);
    expect(c).toMatchObject({ id: r.corpo.id, numero: "CT-2027-001", licitacao_id: lic.comTr, processo_preparatorio_id: processo, fornecedor_cnpj: CNPJ_VENCEDOR, valor_global: "81500.00", situacao: "vigente" });

    const obrigacoes = await dona`select tipo, descricao from obrigacao where contrato_id = ${c!.id} order by tipo`;
    expect(obrigacoes).toEqual([
      { tipo: "relatorio", descricao: "Modelo de gestão do contrato (TR, alínea f): Fiscal designado acompanha as entregas e registra ocorrências." },
      { tipo: "pagamento", descricao: "Critérios de medição e de pagamento (TR, alínea g): Pagamento em até 30 dias após o recebimento definitivo." },
    ]);

    const [evento] = await dona`select tipo, ator_id, payload from evento_auditoria where organizacao_id = ${sessao.organizacaoId} and entidade = 'contrato' and entidade_id = ${c!.id}`;
    expect(evento).toMatchObject({ tipo: "criacao", ator_id: sessao.usuarioId });
    expect(payload(evento!)).toMatchObject({
      origem: "licitacao", licitacaoId: lic.comTr, licitacaoNumero: "PE 011/2027", processoPreparatorioId: processo, lanceVencedorId: lanceVencedor,
      divergeDoVencedor: { fornecedor: false, valor: false }, obrigacoesDoTr: ["f", "g"],
    });
    const eventosObrigacao = await dona`select payload from evento_auditoria where organizacao_id = ${sessao.organizacaoId} and entidade = 'obrigacao'`;
    expect(eventosObrigacao.map((e) => payload(e).alinea).sort()).toEqual(["f", "g"]);
    expect(eventosObrigacao.every((e) => payload(e).contratoId === c!.id && payload(e).origem === "tr")).toBe(true);
  });

  it("a mesma licitação não gera segundo contrato: recusa na rota e índice único no banco", { timeout: 30_000 }, async () => {
    const [c] = await contratosDa(lic.comTr);
    const repetido = await gerar({ numero: "CT-2027-002", licitacaoId: lic.comTr });
    expect(repetido).toEqual({ status: 409, corpo: { erro: LICITACAO_JA_TEM_CONTRATO, id: c!.id } });
    const inserir = (org: string, licitacaoId: string | null, processoId: string | null, numero: string) => dona`
      insert into contrato(organizacao_id, numero, objeto, fornecedor_nome, fornecedor_cnpj, valor_global, data_assinatura, data_fim, licitacao_id, processo_preparatorio_id)
      values (${org}, ${numero}, 'Objeto de exemplo', 'Fornecedor Exemplo Um', ${CNPJ_VENCEDOR}, 10, '2027-04-01', '2028-04-01', ${licitacaoId}, ${processoId})`.catch((e: unknown) => e);
    expect(erroDoBanco(await inserir(sessao.organizacaoId, lic.comTr, null, "CT-2027-003"))).toMatchObject({ codigo: VIOLACAO_UNICIDADE, restricao: "contrato_licitacao_uq" });
    // Chave composta por órgão: a licitação de outro órgão não serve de origem.
    expect(erroDoBanco(await inserir(sessao.organizacaoId, outraLicitacao, null, "CT-2027-004"))).toMatchObject({ codigo: VIOLACAO_CHAVE_ESTRANGEIRA, restricao: "contrato_licitacao_fk" });
    // Processo sem licitação não é origem válida.
    expect(erroDoBanco(await inserir(sessao.organizacaoId, null, processo, "CT-2027-005"))).toMatchObject({ codigo: "23514", restricao: "contrato_processo_exige_licitacao_check" });
    expect(await dona`select 1 from contrato where organizacao_id = ${sessao.organizacaoId}`).toHaveLength(1);
  });

  it("baixa a minuta com os dados do contrato e do TR, restrita aos papéis do órgão", async () => {
    const { GET } = await import("../app/api/contratos/[id]/minuta/route");
    const [c] = await contratosDa(lic.comTr);
    const id = c!.id as string;
    const org = sessao.organizacaoId;
    const [outro] = await dona`select organizacao_id from licitacao where id = ${outraLicitacao}`;
    const [fiscal] = await dona`insert into usuario(organizacao_id, nome, email, papel)
      values (${org}, 'Fiscal Exemplo', ${`fiscal-${id}@exemplo.invalid`}, 'fiscal') returning id`;
    await dona`insert into designacao(organizacao_id, contrato_id, fiscal_id, portaria, data_inicio)
      values (${org}, ${id}, ${fiscal!.id}, 'Portaria de teste', '2027-04-01')`;
    await dona`insert into item_contratado(organizacao_id, contrato_id, descricao, unidade_medida, quantidade_total, valor_unitario)
      values (${org}, ${id}, 'Conjunto aluno', 'conjunto', 200, 407.50)`;
    const baixar = (formato = "", contratoId = id) => GET(
      new Request(`${ORIGEM}/api/contratos/${contratoId}/minuta${formato}`),
      { params: Promise.resolve({ id: contratoId }) },
    );

    try {
      sessao.papel = "leitor";
      const markdown = await baixar();
      expect(markdown.status).toBe(200);
      expect(markdown.headers.get("Content-Type")).toBe("text/markdown; charset=utf-8");
      expect(markdown.headers.get("Content-Disposition")).toMatch(/^attachment; filename="minuta-contrato-.+\.md"$/);
      expect(markdown.headers.get("Cache-Control")).toBe("private, no-store");
      const corpo = await markdown.text();
      expect(corpo).toContain("Contratante: Prefeitura Exemplo (teste contrato da licitação)");
      expect(corpo).toContain("Licitação de origem: PE 011/2027");
      expect(corpo).toContain("Termo de Referência (TR) anexo");
      expect(corpo).toContain("Conforme a alínea g do Termo de Referência anexo.\n\nPagamento em até 30 dias após o recebimento definitivo.");
      expect(corpo).toContain("| Conjunto aluno | conjunto | 200 | R$ 407,50 | R$ 81.500,00 |");
      expect(corpo).toContain("Fiscal designado: Fiscal Exemplo.");
      expect(corpo).toContain("Portaria: Portaria de teste.");

      const word = await baixar("?formato=docx");
      expect(word.status).toBe(200);
      expect(word.headers.get("Content-Type")).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      expect(word.headers.get("Content-Disposition")).toMatch(/^attachment; filename="minuta-contrato-.+\.docx"$/);
      expect(word.headers.get("Cache-Control")).toBe("private, no-store");
      expect(new Uint8Array(await word.arrayBuffer()).slice(0, 4)).toEqual(new Uint8Array([80, 75, 3, 4]));
      expect((await baixar("", "inválido")).status).toBe(404);

      sessao.papel = "fornecedor";
      expect((await baixar()).status).toBe(403);
      sessao.papel = "controlador";
      sessao.organizacaoId = outro!.organizacao_id;
      expect((await baixar()).status).toBe(404);
    } finally {
      sessao.papel = "controlador";
      sessao.organizacaoId = org;
    }
  });

  it("gerações simultâneas: só uma passa; sem processo nem lance, nasce sem obrigações", { timeout: 30_000 }, async () => {
    const respostas = await Promise.all(["CT-2027-010", "CT-2027-011", "CT-2027-012"].map((numero) => gerar({ numero, licitacaoId: lic.semProcesso, fornecedorCnpj: "77777777000177", valorGlobal: 5000 })));
    expect(respostas.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    const contratos = await contratosDa(lic.semProcesso);
    expect(contratos).toHaveLength(1);
    expect(contratos[0]).toMatchObject({ processo_preparatorio_id: null });
    expect(await dona`select 1 from obrigacao where contrato_id = ${contratos[0]!.id}`).toHaveLength(0);
    const [evento] = await dona`select payload from evento_auditoria where entidade = 'contrato' and entidade_id = ${contratos[0]!.id}`;
    expect(payload(evento!)).toMatchObject({ origem: "licitacao", processoPreparatorioId: null, lanceVencedorId: null, divergeDoVencedor: null, obrigacoesDoTr: [] });
  });

  it("contrato manual continua sem vínculo, e o que o usuário altera do vencedor fica na trilha", { timeout: 30_000 }, async () => {
    const manual = await gerar({ numero: "CT-2027-020" });
    expect(manual.status).toBe(201);
    const [c] = await dona`select licitacao_id, processo_preparatorio_id from contrato where id = ${manual.corpo.id!}`;
    expect(c).toEqual({ licitacao_id: null, processo_preparatorio_id: null });
    const [evento] = await dona`select payload from evento_auditoria where entidade = 'contrato' and entidade_id = ${manual.corpo.id!}`;
    expect(payload(evento!)).toMatchObject({ origem: "manual" });

    // Licitação homologada com vencedor registrado; o contrato sai com outro valor.
    await dona`update licitacao set situacao = 'homologada' where id = ${lic.aberta}`;
    await dona`insert into lance(organizacao_id, licitacao_id, fornecedor_cnpj, fornecedor_nome, valor, situacao) values (${sessao.organizacaoId}, ${lic.aberta}, ${CNPJ_VENCEDOR}, 'Fornecedor Exemplo Um', 3000.00, 'vencedor')`;
    const alterado = await gerar({ numero: "CT-2027-021", licitacaoId: lic.aberta, valorGlobal: 2900 });
    expect(alterado.status).toBe(201);
    const [trilha] = await dona`select payload from evento_auditoria where entidade = 'contrato' and entidade_id = ${alterado.corpo.id!}`;
    expect(payload(trilha!).divergeDoVencedor).toEqual({ fornecedor: false, valor: true });
  });

  it("depois do contrato: vínculo do processo e licitação ficam preservados", { timeout: 30_000 }, async () => {
    const desvincular = await acao("desvincular_licitacao", { processoId: processo });
    expect(desvincular.status).toBe(409);
    expect(desvincular.corpo.erro).toContain("já gerou um contrato");
    expect((await dona`select licitacao_id from processos_preparatorios where id = ${processo}`)[0]!.licitacao_id).toBe(lic.comTr);

    const excluir = (id: string) => excluirLicitacao(new Request(`${ORIGEM}/api/licitacoes/${id}`, { method: "DELETE", headers: cabecalhos }), { params: Promise.resolve({ id }) });
    const recusada = await excluir(lic.semProcesso);
    expect(recusada.status).toBe(409);
    expect((await recusada.json()).erro).toContain("já gerou um contrato");
    expect(await dona`select 1 from licitacao where id = ${lic.semProcesso}`).toHaveLength(1);
  });

  it("faixa do ciclo: do contrato, da licitação e do processo chega-se aos mesmos elos", { timeout: 30_000 }, async () => {
    const { comOrganizacao } = await import("@contratacao/db/client");
    const { carregarCiclo } = await import("./ciclo-carga");
    const [c] = await contratosDa(lic.comTr);
    await dona`insert into medicao(organizacao_id, contrato_id, numero, competencia, valor_bruto, valor_liquido) values (${sessao.organizacaoId}, ${c!.id}, 1, '2027-05-01', 100, 100)`;
    const org = sessao.organizacaoId;
    const esperado = [`/planejamento/${exercicio}#item-${item}`, `/fase-preparatoria/${processo}`, `/licitacoes/${lic.comTr}`, `/contratos/${c!.id}`, `/contratos/${c!.id}#medicoes`];
    const partidas = [{ contratoId: c!.id }, { licitacaoId: lic.comTr }, { processoId: processo }] as const;
    const atuais = [3, 2, 1];
    for (const [i, partida] of partidas.entries()) {
      const elos = (await comOrganizacao(org, (tx) => carregarCiclo(tx, org, "controlador", partida)))!;
      expect(elos.map((e) => e.existe)).toEqual([true, true, true, true, true]);
      expect(elos.map((e) => e.href)).toEqual(esperado.map((href, j) => (j === atuais[i] ? null : href)));
      expect(elos[4]!.texto).toBe("1 medição");
    }
    // Contrato manual: só contrato e medições. Fornecedor não recebe a faixa. Outro órgão não enxerga nada.
    const [manual] = await dona`select id from contrato where organizacao_id = ${org} and numero = 'CT-2027-020'`;
    const soContrato = (await comOrganizacao(org, (tx) => carregarCiclo(tx, org, "leitor", { contratoId: manual!.id })))!;
    expect(soContrato.map((e) => e.existe)).toEqual([false, false, false, true, true]);
    expect(await comOrganizacao(org, (tx) => carregarCiclo(tx, org, "fornecedor", { contratoId: c!.id }))).toBeNull();
    const deFora = (await comOrganizacao(org, (tx) => carregarCiclo(tx, org, "controlador", { licitacaoId: outraLicitacao })))!;
    expect(deFora.map((e) => e.existe)).toEqual([false, false, false, false, false]);
  });
});
