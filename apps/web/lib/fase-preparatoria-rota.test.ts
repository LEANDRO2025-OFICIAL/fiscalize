import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";
import { planejamento } from "@contratacao/domain";
import { CAMPOS_ETP, CAMPOS_TR, INCISOS_JUSTIFICAVEIS, campoJustificativa } from "./fase-preparatoria";
import { erroDoBanco, VIOLACAO_CHAVE_ESTRANGEIRA, VIOLACAO_UNICIDADE } from "./erro-banco";

// Integração das rotas com o banco migrado (DIRECT_DATABASE_URL). Sem a variável, é ignorado.
// Dados fictícios: Prefeitura Exemplo.
const urlDona = process.env.DIRECT_DATABASE_URL;

// O driver é dependência de @contratacao/db (o app só fala com o banco por lá); o teste o carrega
// desse pacote para abrir a conexão da dona, usada apenas para montar e conferir os dados.
type Linha = Record<string, any>;
type ConexaoDona = ((texto: TemplateStringsArray, ...valores: unknown[]) => Promise<Linha[]>) & { end(): Promise<void> };
const requerer = createRequire(import.meta.url);
const postgres: (url: string, opcoes: object) => ConexaoDona = createRequire(requerer.resolve("@contratacao/db/client"))("postgres");

const sessao = { usuarioId: "", organizacaoId: "", papel: "controlador", nome: "Controlador Exemplo" };
vi.mock("@/lib/sessao", () => ({ getSessao: async () => sessao }));

describe.skipIf(!urlDona)("fase preparatória: rotas no banco", () => {
  const dona = postgres(urlDona ?? "postgres://x", { max: 1, onnotice: () => {} });
  const ORIGEM = "http://localhost:3000";
  let POST: (request: Request) => Promise<Response>;
  let GET: typeof import("../app/api/fase-preparatoria/[id]/[tipo]/route").GET;
  let excluirLicitacao: (request: Request, contexto: { params: Promise<{ id: string }> }) => Promise<Response>;
  let fecharPool: () => Promise<void>;
  let itens: string[] = [];
  let licitacoes: string[] = [];

  beforeAll(async () => {
    process.env.DATABASE_URL ||= urlDona;
    const sufixo = crypto.randomUUID();
    const [org] = await dona`insert into organizacao(nome, tipo, cnpj) values ('Prefeitura Exemplo (teste fase preparatória)', 'orgao', ${"t" + sufixo}) returning id`;
    sessao.organizacaoId = org!.id;
    const [ator] = await dona`insert into usuario(organizacao_id, nome, email, papel) values (${org!.id}, 'Controlador Exemplo', ${`controle-${sufixo}@exemplo.invalid`}, 'controlador') returning id`;
    sessao.usuarioId = ator!.id;
    const [exercicio] = await dona`insert into exercicios(orgao_id, ano) values (${org!.id}, 2027) returning id`;
    const [plano] = await dona`insert into planos_contratacao(orgao_id, exercicio_id, origem) values (${org!.id}, ${exercicio!.id}, 'manual') returning id`;
    itens = (await dona`insert into itens_plano(orgao_id, plano_id, objeto) values
      (${org!.id}, ${plano!.id}, 'Mobiliário escolar da Prefeitura Exemplo'), (${org!.id}, ${plano!.id}, 'Material de expediente da Prefeitura Exemplo') returning id`).map((l) => l.id);
    licitacoes = (await dona`insert into licitacao(organizacao_id, numero, objeto, modalidade, data_abertura, data_encerramento) values
      (${org!.id}, 'PE 001/2027', 'Mobiliário escolar', 'pregao', '2027-03-01', '2027-03-15'),
      (${org!.id}, 'PE 002/2027', 'Material de expediente', 'pregao', '2027-03-01', '2027-03-15') returning id`).map((l) => l.id);
    ({ POST } = await import("../app/api/fase-preparatoria/route"));
    ({ GET } = await import("../app/api/fase-preparatoria/[id]/[tipo]/route"));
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
    const resposta = await POST(new Request(`${ORIGEM}/api/fase-preparatoria`, { method: "POST", body: form, headers: { origin: ORIGEM, host: "localhost:3000" } }));
    return { status: resposta.status, corpo: (await resposta.json()) as { id?: string; erro?: string } };
  }
  const processoNoBanco = async (id: string) => (await dona`select * from processos_preparatorios where id = ${id}`)[0]!;
  const documento = async (id: string, tipo: string) => (await dona`select * from documentos_preparatorios where processo_id = ${id} and tipo = ${tipo}`)[0]!;
  const baixarEdital = (id: string, consulta = "") => GET(
    new Request(`${ORIGEM}/api/fase-preparatoria/${id}/edital${consulta}`),
    { params: Promise.resolve({ id, tipo: "edital" }) },
  );

  const dfd = (linhas: [string, string, string][]) => ({
    unidadeRequisitante: "Secretaria de Educação da Prefeitura Exemplo", responsavel: "Responsável Exemplo",
    descricaoNecessidade: "Reposição de itens das unidades da rede municipal.", justificativa: "Levantamento interno fictício.",
    dataPrevista: "2027-03-01", prioridade: "alta",
    itemDescricao: linhas.map((l) => l[0]), itemQuantidade: linhas.map((l) => l[1]), itemUnidade: linhas.map((l) => l[2]), itemValor: linhas.map(() => ""),
  });
  const cotar = (processoId: string, itemIndice: number, valor: string) =>
    acao("registrar_cotacao", { processoId, itemIndice: String(itemIndice), fonte: `Fonte Exemplo ${valor}`, tipo: "painel_precos", valor, data: "2026-11-01" });
  const obrigatoriosEtp = Object.fromEntries(CAMPOS_ETP.filter((c) => "obrigatorio" in c).map((c) => [c.nome, "Texto de exemplo."]));
  const justificativasEtp = Object.fromEntries(INCISOS_JUSTIFICAVEIS.map((i) => [campoJustificativa(i), "Não se aplica ao objeto."]));
  const camposTr = Object.fromEntries(CAMPOS_TR.map((c) => [c.nome, "Texto de exemplo."]));

  let a = "";
  let b = "";

  it("pesquisa por item: cotação vai para um item do DFD e o total soma quantidade × referência", { timeout: 30_000 }, async () => {
    a = (await acao("criar_processo", { itemId: itens[0]! })).corpo.id!;
    const semTr = await baixarEdital(a);
    expect(semTr.status).toBe(409);
    expect(await semTr.text()).toContain("Termo de Referência");
    expect((await processoNoBanco(a)).revisao).toBe(0);
    expect((await acao("salvar_dfd", { processoId: a, ...dfd([["Conjunto aluno", "200", "conjunto"], ["Armário de aço", "12,5", "un"]]) })).status).toBe(200);
    expect((await cotar(a, 2, "10,00")).status).toBe(422);
    for (const valor of ["400,00", "410,00", "420,00"]) expect((await cotar(a, 0, valor)).status).toBe(200);
    // Só um item cotado: sem valor total, o ETP não sai.
    expect((await processoNoBanco(a)).analise_precos.valorTotal).toBeNull();
    const cedo = await acao("gerar_etp", { processoId: a, ...obrigatoriosEtp, ...justificativasEtp });
    expect(cedo.status).toBe(409);
    for (const valor of ["900,00", "1000,10", "1100,00"]) expect((await cotar(a, 1, valor)).status).toBe(200);
    const { analise_precos: analise, revisao } = await processoNoBanco(a);
    expect(analise.itens.map((i: { valorTotal: number }) => i.valorTotal)).toEqual([82000, 12501.25]);
    expect(analise.valorTotal).toBe(94501.25);
    expect(revisao).toBe(7); // DFD + 6 cotações

    const reduzir = await acao("salvar_dfd", { processoId: a, ...dfd([["Conjunto aluno", "200", "conjunto"]]) });
    expect(reduzir.status).toBe(409);
    expect(reduzir.corpo.erro).toContain("item 2");
    // Mudar a quantidade refaz o total.
    expect((await acao("salvar_dfd", { processoId: a, ...dfd([["Conjunto aluno", "100", "conjunto"], ["Armário de aço", "12,5", "un"]]) })).status).toBe(200);
    expect((await processoNoBanco(a)).analise_precos.valorTotal).toBe(53501.25);
  });

  it("art. 18, §2º: ETP sem texto nem justificativa fica rascunho e segura o TR; com justificativa conclui", { timeout: 30_000 }, async () => {
    expect((await acao("gerar_etp", { processoId: a, ...obrigatoriosEtp })).status).toBe(200);
    const rascunho = await documento(a, "etp");
    expect(rascunho.status).toBe("rascunho");
    const bloqueios = rascunho.pendencias.filter((p: planejamento.Pendencia) => p.bloqueante);
    expect(bloqueios.map((p: planejamento.Pendencia) => p.campo)).toEqual(INCISOS_JUSTIFICAVEIS.map((i) => `ETP.${i}`));
    expect(bloqueios.every((p: planejamento.Pendencia) => p.fundamento === "Lei 14.133/2021, art. 18, §2º")).toBe(true);
    const tr = await acao("gerar_tr", { processoId: a, ...camposTr });
    expect(tr.status).toBe(409);
    expect(tr.corpo.erro).toContain("art. 18, §2º");

    expect((await acao("gerar_etp", { processoId: a, ...obrigatoriosEtp, ...justificativasEtp })).status).toBe(200);
    const etp = await documento(a, "etp");
    expect(etp.status).toBe("concluido");
    expect(etp.versao).toBe(2);
    expect(etp.insumos[campoJustificativa("XII")]).toBe("Não se aplica ao objeto.");
    expect(etp.secoes.find((s: planejamento.SecaoDocumento) => s.id === "VI").texto).toContain("Valor total estimado da contratação: R$ 53.501,25.");
  });

  it("revisão: o documento é atual enquanto a revisão gravada bate com a do processo", { timeout: 30_000 }, async () => {
    const etp = await documento(a, "etp");
    expect(etp.revisao_processo).toBe((await processoNoBanco(a)).revisao);
    expect((await acao("gerar_tr", { processoId: a, ...camposTr })).status).toBe(200);
    const tr = await documento(a, "tr");
    expect(tr.status).toBe("concluido");
    expect(tr.revisao_processo).toBe(etp.revisao_processo); // gerar o TR não muda a revisão
    expect(tr.secoes.find((s: planejamento.SecaoDocumento) => s.id === "i").texto).toContain("Valor total estimado da contratação: R$ 53.501,25.");

    // Gravações simultâneas: nenhuma revisão se perde e os documentos anteriores ficam para trás.
    const antes = (await processoNoBanco(a)).revisao;
    const respostas = await Promise.all(["media", "menor", "mediana", "media", "mediana"].map((metodo) => acao("definir_metodo", { processoId: a, metodo })));
    expect(respostas.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    expect((await processoNoBanco(a)).revisao).toBe(antes + 5);
    const vinculo = await acao("vincular_licitacao", { processoId: a, licitacaoId: licitacoes[0]! });
    expect(vinculo.status).toBe(409); // TR desatualizado

    // Geração do ETP concorrendo com mudança de método: o ETP só é atual se foi o último a gravar.
    await Promise.all([
      acao("gerar_etp", { processoId: a, ...obrigatoriosEtp, ...justificativasEtp }),
      acao("definir_metodo", { processoId: a, metodo: "mediana" }),
    ]);
    const [processo, novoEtp, eventos] = [await processoNoBanco(a), await documento(a, "etp"),
      await dona`select entidade from evento_auditoria where organizacao_id = ${sessao.organizacaoId} order by sequencia desc limit 1`];
    expect(processo.revisao).toBe(antes + 7);
    expect(novoEtp.revisao_processo === processo.revisao).toBe(eventos[0]!.entidade === "documento_preparatorio");

    expect((await acao("definir_metodo", { processoId: a, metodo: "mediana" })).status).toBe(200);
    expect((await acao("gerar_etp", { processoId: a, ...obrigatoriosEtp, ...justificativasEtp })).status).toBe(200);
    expect((await acao("gerar_tr", { processoId: a, ...camposTr })).status).toBe(200);
  });

  it("vínculo: licitação exclusiva, processo congelado, exclusão recusada com 409 e desvínculo auditado", { timeout: 30_000 }, async () => {
    b = (await acao("criar_processo", { itemId: itens[1]! })).corpo.id!;
    expect((await acao("salvar_dfd", { processoId: b, ...dfd([["Papel sulfite", "50", "caixa"]]) })).status).toBe(200);
    for (const valor of ["100,00", "110,00", "120,00"]) expect((await cotar(b, 0, valor)).status).toBe(200);
    expect((await acao("gerar_etp", { processoId: b, ...obrigatoriosEtp, ...justificativasEtp })).status).toBe(200);
    expect((await acao("gerar_tr", { processoId: b, ...camposTr })).status).toBe(200);

    const [l1, l2] = licitacoes as [string, string];
    const semLicitacao = await baixarEdital(a);
    expect(semLicitacao.status).toBe(409);
    expect(await semLicitacao.text()).toContain("Vincule uma licitação");
    expect((await acao("vincular_licitacao", { processoId: a, licitacaoId: l1 })).status).toBe(200);
    expect((await acao("vincular_licitacao", { processoId: a, licitacaoId: l1 })).status).toBe(200); // repetir não muda nada

    const md = await baixarEdital(a);
    expect(md.status).toBe(200);
    expect(md.headers.get("Content-Type")).toBe("text/markdown; charset=utf-8");
    expect(await md.text()).toContain("- Número: PE 001/2027");
    const word = await baixarEdital(a, "?formato=docx");
    expect(word.status).toBe(200);
    expect(word.headers.get("Content-Disposition")).toBe(`attachment; filename="minuta-edital-${a.slice(0, 8)}.docx"`);
    expect(new Uint8Array(await word.arrayBuffer()).slice(0, 4)).toEqual(new Uint8Array([80, 75, 3, 4]));
    const orgao = sessao.organizacaoId;
    try {
      sessao.organizacaoId = crypto.randomUUID();
      expect((await baixarEdital(a)).status).toBe(404);
    } finally {
      sessao.organizacaoId = orgao;
    }

    const duplicado = await acao("vincular_licitacao", { processoId: b, licitacaoId: l1 });
    expect(duplicado.status).toBe(409);
    expect(duplicado.corpo.erro).toContain("já está vinculada a outro processo");
    // A regra também vale no banco: índice único parcial em (orgao_id, licitacao_id).
    const violacao = await dona`update processos_preparatorios set licitacao_id = ${l1} where id = ${b}`.catch((e: unknown) => e);
    expect(erroDoBanco(violacao)).toMatchObject({ codigo: VIOLACAO_UNICIDADE, restricao: "processos_preparatorios_licitacao_uq" });

    const trocar = await acao("vincular_licitacao", { processoId: a, licitacaoId: l2 });
    expect(trocar.status).toBe(409);
    expect(trocar.corpo.erro).toContain("Desvincule antes");

    const [cotacao] = await dona`select id from cotacoes_preco where processo_id = ${a} limit 1`;
    const edicoes = await Promise.all([
      acao("salvar_dfd", { processoId: a, ...dfd([["Conjunto aluno", "100", "conjunto"], ["Armário de aço", "12,5", "un"]]) }),
      cotar(a, 0, "405,00"),
      acao("remover_cotacao", { processoId: a, cotacaoId: cotacao!.id }),
      acao("definir_metodo", { processoId: a, metodo: "media" }),
      acao("gerar_etp", { processoId: a, ...obrigatoriosEtp, ...justificativasEtp }),
      acao("gerar_tr", { processoId: a, ...camposTr }),
    ]);
    for (const r of edicoes) expect(r).toEqual({ status: 409, corpo: { erro: planejamento.MENSAGEM_PROCESSO_VINCULADO } });

    const excluir = (id: string) => excluirLicitacao(
      new Request(`${ORIGEM}/api/licitacoes/${id}`, { method: "DELETE", headers: { origin: ORIGEM, host: "localhost:3000" } }),
      { params: Promise.resolve({ id }) },
    );
    const recusada = await excluir(l1);
    expect(recusada.status).toBe(409);
    expect((await recusada.json()).erro).toContain("Desvincule a licitação no processo antes de excluí-la");
    expect(await dona`select 1 from licitacao where id = ${l1}`).toHaveLength(1);
    // Sem a checagem prévia (corrida), a chave estrangeira recusa com 23503, que a rota traduz em 409.
    const fk = await dona`delete from licitacao where id = ${l1}`.catch((e: unknown) => e);
    expect(erroDoBanco(fk)).toMatchObject({ codigo: VIOLACAO_CHAVE_ESTRANGEIRA, tabela: "processos_preparatorios" });

    expect((await acao("desvincular_licitacao", { processoId: a })).status).toBe(200);
    expect((await processoNoBanco(a)).licitacao_id).toBeNull();
    const [evento] = await dona`select tipo, ator_id, payload from evento_auditoria
      where organizacao_id = ${sessao.organizacaoId} and entidade = 'processo_preparatorio' and entidade_id = ${a} order by sequencia desc limit 1`;
    expect(evento).toMatchObject({ tipo: "alteracao", ator_id: sessao.usuarioId });
    const payload = typeof evento!.payload === "string" ? JSON.parse(evento!.payload) : evento!.payload;
    expect(payload).toMatchObject({ acao: "desvincular_licitacao", licitacaoAnteriorId: l1 });
    expect((await acao("desvincular_licitacao", { processoId: a })).status).toBe(409);

    // Desvinculado: o processo volta a aceitar edição, a licitação fica livre e pode ser excluída.
    expect((await acao("definir_metodo", { processoId: a, metodo: "media" })).status).toBe(200);
    expect((await acao("vincular_licitacao", { processoId: b, licitacaoId: l1 })).status).toBe(200);
    expect((await excluir(l2)).status).toBe(200);
    expect(await dona`select 1 from licitacao where id = ${l2}`).toHaveLength(0);
  });
});
