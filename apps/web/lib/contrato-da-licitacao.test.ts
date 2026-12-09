import { describe, expect, it } from "vitest";
import { elosDoCiclo, type DadosCiclo } from "./ciclo";
import {
  LICITACAO_JA_TEM_CONTRATO, MAX_DESCRICAO_OBRIGACAO, divergenciasDoVencedor, lanceVencedor, obrigacoesDoTr,
  rascunhoDoContrato, recusaDaGeracao, trConcluido,
} from "./contrato-da-licitacao";
import { mensagemLicitacaoEmUso } from "./erro-banco";
import { fimDaVigencia, prazoDoTexto } from "./prazo-vigencia";

// Dados fictícios: Prefeitura Exemplo e fornecedores de exemplo.
const lance = (id: string, situacao: string, valor = "1000.00") =>
  ({ id, fornecedorNome: `Fornecedor Exemplo ${id}`, fornecedorCnpj: "99.999.999/0001-99", valor, situacao });
const secao = (id: string, texto: string, pendente = false) => ({ id, titulo: id, texto, obrigatoria: true, pendente });
const licitacao = { id: "l1", numero: "PE 010/2027", objeto: "Mobiliário escolar da Prefeitura Exemplo" };

describe("geração do contrato: situação da licitação", () => {
  it("só a licitação homologada gera contrato", () => {
    for (const situacao of ["aberta", "em_andamento", "deserta", "cancelada", "arquivada"]) {
      expect(recusaDaGeracao({ situacao, contratoExistente: null })).toContain("homologada");
    }
    expect(recusaDaGeracao({ situacao: "homologada", contratoExistente: null })).toBeNull();
  });
  it("licitação que já gerou contrato não gera outro", () => {
    expect(recusaDaGeracao({ situacao: "homologada", contratoExistente: "c1" })).toBe(LICITACAO_JA_TEM_CONTRATO);
  });
});

describe("vencedor registrado", () => {
  it("usa o lance marcado como vencedor, não o menor valor", () => {
    const { vencedor, aviso } = lanceVencedor([lance("a", "ativo", "500.00"), lance("b", "vencedor", "900.00"), lance("c", "desclassificado", "100.00")]);
    expect(vencedor?.id).toBe("b");
    expect(aviso).toBeNull();
  });
  it("sem vencedor único, deixa fornecedor e valor para o usuário e avisa o motivo", () => {
    expect(lanceVencedor([])).toMatchObject({ vencedor: null, aviso: expect.stringContaining("não tem lance ou proposta") });
    expect(lanceVencedor([lance("a", "ativo")])).toMatchObject({ vencedor: null, aviso: expect.stringContaining("Nenhum lance está marcado") });
    expect(lanceVencedor([lance("a", "vencedor"), lance("b", "vencedor")])).toMatchObject({ vencedor: null, aviso: expect.stringContaining("mais de um lance") });
  });
});

describe("obrigações iniciais a partir do TR (art. 6º, XXIII, alíneas f e g)", () => {
  it("alínea f vira relatório e alínea g vira pagamento", () => {
    const obrigacoes = obrigacoesDoTr([secao("e", "Entrega única."), secao("f", "Fiscal designado  acompanha\n a execução."), secao("g", "Pagamento após o recebimento definitivo.")]);
    expect(obrigacoes).toEqual([
      { alinea: "f", tipo: "relatorio", descricao: "Modelo de gestão do contrato (TR, alínea f): Fiscal designado acompanha a execução." },
      { alinea: "g", tipo: "pagamento", descricao: "Critérios de medição e de pagamento (TR, alínea g): Pagamento após o recebimento definitivo." },
    ]);
  });
  it("alínea pendente, vazia ou ausente não gera obrigação", () => {
    expect(obrigacoesDoTr([secao("f", "[PREENCHER]", true), secao("g", "   ")])).toEqual([]);
    expect(obrigacoesDoTr([])).toEqual([]);
  });
  it("texto longo é cortado no limite do cadastro de obrigações", () => {
    const [o] = obrigacoesDoTr([secao("f", "x".repeat(2000))]);
    expect(o!.descricao).toHaveLength(MAX_DESCRICAO_OBRIGACAO);
    expect(o!.descricao.endsWith("…")).toBe(true);
  });
});

describe("TR que instrui o contrato", () => {
  const processo = {
    id: "p1", itemPlanoId: "i1", revisao: 3, analisePrecos: null,
    dfd: { unidadeRequisitante: "Secretaria de Educação", responsavel: "Responsável Exemplo", descricaoNecessidade: "Reposição.", justificativa: "Levantamento.", itens: [{ descricao: "Conjunto aluno", quantidade: 10, unidade: "un" }], dataPrevista: "2027-03-01", prioridade: "alta" as const },
  };
  const documento = (status: string, revisaoProcesso: number, tipo = "tr") => ({
    id: tipo === "tr" ? "d1" : "d0", orgaoId: "o1", processoId: "p1", tipo, versao: 1, titulo: "TR", aviso: "", secoes: [], pendencias: [], insumos: {},
    status, revisaoProcesso, geradoPorId: "u1", geradoEm: new Date(),
  }) as unknown as Parameters<typeof trConcluido>[1][number];
  it("rascunho, TR desatualizado ou ausente não instruem o contrato", () => {
    const etp = documento("concluido", 3, "etp");
    expect(trConcluido(processo as never, [etp])).toBeNull();
    expect(trConcluido(processo as never, [etp, documento("rascunho", 3)])).toBeNull();
    expect(trConcluido(processo as never, [etp, documento("concluido", 2)])).toBeNull();
  });
  it("TR concluído na revisão atual do processo instrui o contrato", () => {
    expect(trConcluido(processo as never, [documento("concluido", 3, "etp"), documento("concluido", 3)])?.id).toBe("d1");
  });
});

describe("rascunho do contrato", () => {
  const tr = { secoes: [secao("f", "Gestão pelo fiscal."), secao("g", "Medição mensal.")], insumos: { prazoVigencia: " 12 meses ", prorrogacao: "Admitida, conforme o edital." } };
  it("com vencedor e TR: objeto, fornecedor, valor, vigência, prorrogação e obrigações", () => {
    const r = rascunhoDoContrato({ licitacao, lances: [lance("a", "ativo", "90.00"), lance("b", "vencedor", "1234.5")], processoId: "p1", tr });
    expect(r).toMatchObject({
      licitacaoId: "l1", licitacaoNumero: "PE 010/2027", processoId: "p1", objeto: licitacao.objeto,
      fornecedorNome: "Fornecedor Exemplo b", fornecedorCnpj: "99.999.999/0001-99", valorGlobal: "1234,50", lanceVencedorId: "b",
      prazoVigencia: "12 meses", prorrogacao: "Admitida, conforme o edital.", avisos: [],
    });
    expect(r.obrigacoes.map((o) => o.alinea)).toEqual(["f", "g"]);
  });
  it("sem lance e sem processo: só o objeto é proposto, com avisos", () => {
    const r = rascunhoDoContrato({ licitacao, lances: [], processoId: null, tr: null });
    expect(r).toMatchObject({ fornecedorNome: "", fornecedorCnpj: "", valorGlobal: "", lanceVencedorId: null, prazoVigencia: null, prorrogacao: null, obrigacoes: [] });
    expect(r.avisos).toHaveLength(2);
  });
  it("processo vinculado sem TR concluído não propõe vigência nem obrigações", () => {
    const r = rascunhoDoContrato({ licitacao, lances: [lance("b", "vencedor")], processoId: "p1", tr: null });
    expect(r.obrigacoes).toEqual([]);
    expect(r.avisos).toEqual([expect.stringContaining("não tem termo de referência concluído")]);
  });
});

describe("divergência em relação ao vencedor (trilha de auditoria)", () => {
  it("compara CNPJ só pelos dígitos e valor com duas casas", () => {
    const vencedor = { fornecedorCnpj: "99.999.999/0001-99", valor: "1234.50" };
    expect(divergenciasDoVencedor(vencedor, { fornecedorCnpj: "99999999000199", valorGlobal: 1234.5 })).toEqual({ fornecedor: false, valor: false });
    expect(divergenciasDoVencedor(vencedor, { fornecedorCnpj: "88888888000188", valorGlobal: 1200 })).toEqual({ fornecedor: true, valor: true });
    expect(divergenciasDoVencedor(null, { fornecedorCnpj: "99999999000199", valorGlobal: 1 })).toBeNull();
  });
});

describe("prazo do TR e fim da vigência sugerido", () => {
  it("lê um único prazo em dias, meses ou anos", () => {
    expect(prazoDoTexto("12 meses")).toEqual({ quantidade: 12, unidade: "meses" });
    expect(prazoDoTexto("1 (um) ano, contado da assinatura")).toEqual({ quantidade: 1, unidade: "anos" });
    expect(prazoDoTexto("90 dias")).toEqual({ quantidade: 90, unidade: "dias" });
    expect(prazoDoTexto("1 mês")).toEqual({ quantidade: 1, unidade: "meses" });
  });
  it("texto sem prazo, com mais de um prazo ou com zero não sugere nada", () => {
    for (const texto of [null, "", "Até o recebimento definitivo", "12 meses, com entrega em 30 dias", "0 meses"]) expect(prazoDoTexto(texto)).toBeNull();
  });
  it("soma o prazo à assinatura, respeitando o fim do mês", () => {
    expect(fimDaVigencia("2027-03-15", { quantidade: 12, unidade: "meses" })).toBe("2028-03-15");
    expect(fimDaVigencia("2027-01-31", { quantidade: 1, unidade: "meses" })).toBe("2027-02-28");
    expect(fimDaVigencia("2028-02-29", { quantidade: 1, unidade: "anos" })).toBe("2029-02-28");
    expect(fimDaVigencia("2027-03-15", { quantidade: 90, unidade: "dias" })).toBe("2027-06-13");
  });
  it("data inválida ou prazo ausente não sugere nada", () => {
    expect(fimDaVigencia("2027-02-30", { quantidade: 1, unidade: "meses" })).toBeNull();
    expect(fimDaVigencia("15/03/2027", { quantidade: 1, unidade: "meses" })).toBeNull();
    expect(fimDaVigencia("2027-03-15", null)).toBeNull();
  });
});

describe("faixa Ciclo da contratação", () => {
  const completo: DadosCiclo = {
    item: { id: "i1", objeto: "Mobiliário escolar", exercicioId: "e1", ano: 2027 },
    processo: { id: "p1", objeto: "Mobiliário escolar" },
    licitacao: { id: "l1", numero: "PE 010/2027" },
    contrato: { id: "c1", numero: "CT-2027-001" },
    medicoes: 2,
  };
  it("ciclo completo: cinco elos na ordem, todos com link, menos a própria página", () => {
    const elos = elosDoCiclo(completo, "licitacao");
    expect(elos.map((e) => e.chave)).toEqual(["pca", "processo", "licitacao", "contrato", "medicoes"]);
    expect(elos.map((e) => e.href)).toEqual(["/planejamento/e1#item-i1", "/fase-preparatoria/p1", null, "/contratos/c1", "/contratos/c1#medicoes"]);
    expect(elos.map((e) => e.atual)).toEqual([false, false, true, false, false]);
    expect(elos.every((e) => e.existe)).toBe(true);
    expect(elos[4]!.texto).toBe("2 medições");
  });
  it("contrato cadastrado sem licitação: só contrato e medições existem", () => {
    const elos = elosDoCiclo({ item: null, processo: null, licitacao: null, contrato: completo.contrato, medicoes: 0 }, "contrato");
    expect(elos.map((e) => e.existe)).toEqual([false, false, false, true, true]);
    expect(elos.map((e) => e.href)).toEqual([null, null, null, null, "/contratos/c1#medicoes"]);
    expect(elos[4]!.texto).toBe("Nenhuma medição");
  });
  it("processo ainda sem licitação: os elos seguintes aparecem sem link", () => {
    const elos = elosDoCiclo({ ...completo, licitacao: null, contrato: null, medicoes: null }, "processo");
    expect(elos.map((e) => e.href)).toEqual(["/planejamento/e1#item-i1", null, null, null, null]);
    expect(elos.slice(2).map((e) => e.texto)).toEqual(["Ainda não vinculada", "Ainda não gerado", "Dependem do contrato"]);
  });
});

describe("exclusão de licitação com contrato", () => {
  it("a recusa da chave estrangeira do contrato tem mensagem própria", () => {
    expect(mensagemLicitacaoEmUso({ codigo: "23503", tabela: "contrato", restricao: "contrato_licitacao_fk" })).toContain("já gerou um contrato");
    expect(mensagemLicitacaoEmUso({ codigo: "23503", tabela: "processos_preparatorios" })).toContain("Desvincule");
  });
});
