import { describe, expect, it } from "vitest";
import { planejamento } from "@contratacao/domain";
import {
  CAMPOS_ETP, CAMPOS_TR, INCISOS_JUSTIFICAVEIS, analiseDoProcesso, campoJustificativa, dfdDoProcesso, documentoSalvo, estadoDoProcesso,
  insumosPreenchidos, itensParaCotacao, justificativasDosInsumos, montarItensDfd, nomeArquivoMarkdown, numeroDecimal, MAX_ITENS_DFD,
} from "./fase-preparatoria";
import { VIOLACAO_CHAVE_ESTRANGEIRA, VIOLACAO_UNICIDADE, erroDoBanco, mensagemLicitacaoEmUso } from "./erro-banco";

// Dados fictícios: Prefeitura Exemplo.
const linha = (o: Partial<Record<"descricao" | "quantidade" | "unidade" | "valor", string>> = {}) =>
  ({ descricao: "", quantidade: "", unidade: "", valor: "", ...o });

describe("numeroDecimal", () => {
  it("aceita notação brasileira e com ponto", () => {
    expect(numeroDecimal("1.234,56", 2)).toBe(1234.56);
    expect(numeroDecimal("1234.56", 2)).toBe(1234.56);
    expect(numeroDecimal(" 10 ", 2)).toBe(10);
  });

  it("recusa negativo, texto, notação científica e casas a mais", () => {
    for (const texto of ["-1", "abc", "1e5", "1,234", "", "1,2,3", "Infinity"]) expect(numeroDecimal(texto, 2)).toBeNull();
    expect(numeroDecimal("1,5", 0)).toBeNull();
  });
});

describe("montarItensDfd", () => {
  it("ignora linhas vazias e converte os números", () => {
    expect(montarItensDfd([
      linha({ descricao: " Conjunto aluno ", quantidade: "200", unidade: "conjunto", valor: "410,50" }),
      linha(),
      linha({ descricao: "Armário", quantidade: "12,5", unidade: "un" }),
    ])).toEqual({ itens: [
      { descricao: "Conjunto aluno", quantidade: 200, unidade: "conjunto", valorUnitarioEstimado: 410.5 },
      { descricao: "Armário", quantidade: 12.5, unidade: "un" },
    ] });
  });

  it("recusa número inválido indicando o item", () => {
    expect(montarItensDfd([linha({ descricao: "Armário", quantidade: "doze", unidade: "un" })])).toEqual({ erro: "Quantidade inválida no item 1." });
    expect(montarItensDfd([linha(), linha({ descricao: "Armário", quantidade: "1", unidade: "un", valor: "-3" })])).toEqual({ erro: "Valor unitário inválido no item 2." });
  });

  it("linha incompleta é mantida para validarDfd apontar a pendência com fundamento", () => {
    const r = montarItensDfd([linha({ descricao: "Armário" })]);
    if ("erro" in r) throw new Error(r.erro);
    const pendencias = planejamento.validarDfd({
      id: "p", itemPcaId: "i", unidadeRequisitante: "Secretaria Exemplo", responsavel: "Responsável Exemplo",
      descricaoNecessidade: "Necessidade", justificativa: "Justificativa", itens: r.itens,
      dataPrevista: "2027-03-01", prioridade: "media", vinculadoPca: true,
    }).filter((p) => p.bloqueante);
    expect(pendencias.map((p) => p.campo)).toEqual(["itens[0].quantidade", "itens[0].unidade"]);
  });

  it("limita a quantidade de itens", () => {
    const muitas = Array.from({ length: MAX_ITENS_DFD + 1 }, () => linha({ descricao: "Item", quantidade: "1", unidade: "un" }));
    expect("erro" in montarItensDfd(muitas)).toBe(true);
  });
});

describe("insumos dos documentos", () => {
  it("descarta campos vazios para o motor herdar o conteúdo ou apontar a pendência", () => {
    expect(insumosPreenchidos({ requisitos: " Norma técnica ", solucao: "  ", viabilidade: "" })).toEqual({ requisitos: "Norma técnica" });
  });

  it("os campos do formulário são exatamente os insumos textuais dos motores", () => {
    const etp: (keyof planejamento.InsumosEtp)[] = CAMPOS_ETP.map((c) => c.nome);
    const tr: (keyof planejamento.InsumosTr)[] = CAMPOS_TR.map((c) => c.nome);
    expect(new Set(etp).size).toBe(10);
    expect(new Set(tr).size).toBe(10);
  });

  it("os campos marcados como obrigatórios bastam para concluir ETP e TR", () => {
    const dfd: planejamento.Dfd = {
      id: "p", itemPcaId: "i", unidadeRequisitante: "Secretaria Exemplo", responsavel: "Responsável Exemplo",
      descricaoNecessidade: "Necessidade", justificativa: "Justificativa",
      itens: [{ descricao: "Item", quantidade: 1, unidade: "un" }], dataPrevista: "2027-03-01", prioridade: "media", vinculadoPca: true,
    };
    const precos = planejamento.analisarPrecos(
      [400, 410, 420].map((valor) => ({ fonte: `Fonte Exemplo ${valor}`, tipo: "painel_precos" as const, valor, data: "2026-11-01" })),
      { hoje: "2026-12-09" },
    );
    const preencher = (campos: readonly { nome: string; obrigatorio?: boolean }[]) =>
      Object.fromEntries(campos.filter((c) => c.obrigatorio).map((c) => [c.nome, "Texto de exemplo."]));
    const etp = planejamento.gerarEtp(dfd, { ...preencher(CAMPOS_ETP), precos });
    expect(planejamento.statusDocumento(etp)).toBe("concluido");
    // Solução e requisitos vêm do ETP quando preenchidos lá; sem eles, o TR precisa recebê-los.
    const tr = planejamento.gerarTr(etp, { ...preencher(CAMPOS_TR), precos });
    expect(tr.pendencias.filter((p) => p.bloqueante).map((p) => p.campo)).toEqual(["TR.c", "TR.d"]);
    const completo = planejamento.gerarTr(etp, { ...preencher(CAMPOS_TR), solucao: "Solução.", requisitos: "Requisitos.", precos });
    expect(planejamento.statusDocumento(completo)).toBe("concluido");
  });
});

describe("estado do processo", () => {
  const processo = {
    id: "00000000-0000-4000-8000-000000000001", itemPlanoId: "00000000-0000-4000-8000-000000000002",
    dfd: null, revisao: 0, analisePrecos: null,
  };
  const dfd = {
    unidadeRequisitante: "Secretaria Exemplo", responsavel: "Responsável Exemplo", descricaoNecessidade: "Necessidade",
    justificativa: "Justificativa", itens: [{ descricao: "Item", quantidade: 1, unidade: "un" }],
    dataPrevista: "2027-03-01", prioridade: "media" as const,
  };

  it("o DFD sempre aponta para o item do PCA que originou o processo", () => {
    expect(dfdDoProcesso(processo)).toBeNull();
    expect(dfdDoProcesso({ ...processo, dfd })).toMatchObject({ id: processo.id, itemPcaId: processo.itemPlanoId, vinculadoPca: true });
  });

  it("converte os registros salvos no estado usado pelas regras", () => {
    const salvo = {
      id: "d", orgaoId: "o", processoId: processo.id, tipo: "etp" as const, versao: 2, titulo: "ETP", aviso: "Requer revisão humana.",
      secoes: [], pendencias: [], insumos: {}, status: "concluido" as const, revisaoProcesso: 2, geradoPorId: "u", geradoEm: new Date(3000),
    };
    const estado = estadoDoProcesso({ ...processo, dfd, revisao: 2 }, 0, [salvo]);
    expect(estado).toMatchObject({ revisao: 2, cotacoes: 0, analise: null, tr: null });
    expect(estado.etp).toEqual({ status: "concluido", secoes: [], pendencias: [], revisao: 2 });
    expect(documentoSalvo(salvo)).toEqual({ titulo: "ETP", secoes: [], pendencias: [], aviso: "Requer revisão humana." });
    expect(planejamento.andamentoProcesso(estado).map((e) => e.situacao)).toEqual(["concluida", "nao_iniciada", "concluida", "nao_iniciada"]);
  });

  it("documento é atual pela revisão gravada, qualquer que seja o horário da geração", () => {
    const salvo = {
      id: "d", orgaoId: "o", processoId: processo.id, tipo: "etp" as const, versao: 1, titulo: "ETP", aviso: "Requer revisão humana.",
      secoes: [], pendencias: [], insumos: {}, status: "concluido" as const, revisaoProcesso: 2, geradoPorId: "u", geradoEm: new Date(0),
    };
    const situacaoEtp = (revisao: number) =>
      planejamento.andamentoProcesso(estadoDoProcesso({ ...processo, dfd, revisao }, 0, [salvo]))[2]?.situacao;
    expect(situacaoEtp(2)).toBe("concluida");
    expect(situacaoEtp(3)).toBe("desatualizada");
  });

  it("o estado usa o valor total por item como estimativa; análise em formato antigo conta como ausente", () => {
    const itens = [{ descricao: "Item A", quantidade: 2, unidade: "un" }, { descricao: "Item B", quantidade: 3, unidade: "un" }];
    const cot = (item: number, valor: number) => ({ item, fonte: `Fonte Exemplo ${valor}`, tipo: "painel_precos" as const, valor, data: "2026-11-01" });
    const completa = planejamento.analisarPrecosPorItem(itens, [cot(0, 10), cot(1, 20)], { hoje: "2026-12-09" });
    expect(estadoDoProcesso({ ...processo, analisePrecos: completa }, 2, []).analise?.estimativa).toBe(80);
    const parcial = planejamento.analisarPrecosPorItem(itens, [cot(0, 10)], { hoje: "2026-12-09" });
    expect(estadoDoProcesso({ ...processo, analisePrecos: parcial }, 1, []).analise?.estimativa).toBeNull();
    const antiga = planejamento.analisarPrecos([cot(0, 10)], { hoje: "2026-12-09" }) as never;
    expect(analiseDoProcesso({ analisePrecos: antiga })).toBeNull();
  });

  it("antes do DFD, as cotações valem para o objeto do item do PCA", () => {
    expect(itensParaCotacao({ dfd: null, objeto: "Objeto Exemplo" })).toEqual([{ descricao: "Objeto Exemplo", quantidade: 0, unidade: "" }]);
    expect(itensParaCotacao({ dfd, objeto: "Objeto Exemplo" })).toBe(dfd.itens);
  });
});

describe("justificativas do art. 18, §2º no formulário do ETP", () => {
  it("só os incisos não obrigatórios preenchidos pelo usuário admitem justificativa", () => {
    expect(INCISOS_JUSTIFICAVEIS).toEqual(["III", "V", "VII", "IX", "X", "XI", "XII"]);
    for (const inciso of INCISOS_JUSTIFICAVEIS) expect(planejamento.INCISOS_OBRIGATORIOS_ETP).not.toContain(inciso);
  });

  it("extrai dos insumos gravados as justificativas por inciso", () => {
    expect(justificativasDosInsumos({ requisitos: "Texto", [campoJustificativa("XII")]: "Sem impacto relevante.", justificativa_XIII: "Ignorada" }))
      .toEqual({ XII: "Sem impacto relevante." });
  });

  it("só os campos obrigatórios não concluem mais o ETP: cada inciso restante pede texto ou justificativa", () => {
    const dfdCompleto: planejamento.Dfd = {
      id: "p", itemPcaId: "i", unidadeRequisitante: "Secretaria Exemplo", responsavel: "Responsável Exemplo",
      descricaoNecessidade: "Necessidade", justificativa: "Justificativa",
      itens: [{ descricao: "Item", quantidade: 1, unidade: "un" }], dataPrevista: "2027-03-01", prioridade: "media", vinculadoPca: true,
    };
    const precosPorItem = planejamento.analisarPrecosPorItem(dfdCompleto.itens,
      [400, 410, 420].map((valor) => ({ item: 0, fonte: `Fonte Exemplo ${valor}`, tipo: "painel_precos" as const, valor, data: "2026-11-01" })),
      { hoje: "2026-12-09" });
    const obrigatorios = Object.fromEntries(CAMPOS_ETP.filter((c) => "obrigatorio" in c).map((c) => [c.nome, "Texto de exemplo."]));
    const semJustificar = planejamento.gerarEtpDaFase(dfdCompleto, { ...obrigatorios, precosPorItem });
    expect(planejamento.statusDocumento(semJustificar)).toBe("rascunho");
    expect(planejamento.incisosSemJustificativa(semJustificar)).toEqual([...INCISOS_JUSTIFICAVEIS]);

    const insumos = Object.fromEntries(INCISOS_JUSTIFICAVEIS.map((inciso) => [campoJustificativa(inciso), "Não se aplica ao objeto."]));
    const justificado = planejamento.gerarEtpDaFase(dfdCompleto, { ...obrigatorios, precosPorItem, justificativas: justificativasDosInsumos(insumos) });
    expect(planejamento.statusDocumento(justificado)).toBe("concluido");
  });
});

describe("erros do banco", () => {
  it("lê o SQLSTATE do erro do driver, com ou sem invólucro", () => {
    const driver = Object.assign(new Error("violates foreign key constraint"), {
      code: "23503", constraint_name: "processos_preparatorios_orgao_id_licitacao_id_fkey", table_name: "processos_preparatorios",
    });
    expect(erroDoBanco(driver).codigo).toBe(VIOLACAO_CHAVE_ESTRANGEIRA);
    expect(erroDoBanco(new Error("Failed query", { cause: driver }))).toEqual({
      codigo: "23503", restricao: "processos_preparatorios_orgao_id_licitacao_id_fkey", tabela: "processos_preparatorios",
    });
    expect(erroDoBanco(new Error("outro erro"))).toEqual({});
    expect(erroDoBanco(Object.assign(new Error("rede"), { code: "ECONNRESET" }))).toEqual({});
    expect(erroDoBanco(null)).toEqual({});
  });

  it("excluir licitação vinculada devolve mensagem que manda desvincular", () => {
    expect(mensagemLicitacaoEmUso({ codigo: "23503", tabela: "processos_preparatorios" })).toContain("Desvincule a licitação no processo");
    expect(mensagemLicitacaoEmUso({ codigo: "23503", restricao: "processos_preparatorios_orgao_id_licitacao_id_fkey" })).toContain("fase preparatória");
    expect(mensagemLicitacaoEmUso({ codigo: "23503", tabela: "lance" })).toBe("Esta licitação possui registros vinculados e não pode ser excluída.");
    expect(VIOLACAO_UNICIDADE).toBe("23505");
  });
});

describe("nomeArquivoMarkdown", () => {
  it("gera nome ASCII sem caracteres de cabeçalho", () => {
    expect(nomeArquivoMarkdown("etp", 'Aquisição de "mobiliário"\r\nescolar / 2027')).toBe("etp-aquisicao-de-mobiliario-escolar-2027.md");
    expect(nomeArquivoMarkdown("tr", "???")).toBe("tr-processo.md");
    expect(nomeArquivoMarkdown("tr", "a".repeat(200))).toHaveLength(3 + 60 + 3);
  });
});
