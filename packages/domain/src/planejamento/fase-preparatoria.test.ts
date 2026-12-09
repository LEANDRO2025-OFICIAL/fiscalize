import { describe, expect, it } from "vitest";
import {
  analisarPrecos, andamentoProcesso, avisosPrazoFornecedor, etpDesatualizado, gerarEtp, gerarTr,
  impedimentosEtp, impedimentosTr, impedimentosVinculo, incisosObrigatoriosPendentes, statusDocumento,
  trDesatualizado, validarCotacao, FONTES_PRECO, INCISOS_OBRIGATORIOS_ETP,
  analisarPrecosPorItem, cotacoesSemItem, edicaoBloqueadaPorVinculo, gerarEtpDaFase, incisosSemJustificativa,
  recusaDoVinculo, textoPrecosPorItem, validarItemCotacao, MENSAGEM_PROCESSO_VINCULADO,
  type Cotacao, type CotacaoItem, type Dfd, type DocumentoGerado, type Documento, type EstadoProcesso, type InsumosEtp, type InsumosTr,
} from "./index";

// Dados fictícios: Prefeitura Exemplo.
const hoje = "2026-12-09";
const dfd: Dfd = {
  id: "processo-exemplo",
  itemPcaId: "item-exemplo",
  unidadeRequisitante: "Secretaria de Educação da Prefeitura Exemplo",
  responsavel: "Responsável Exemplo",
  descricaoNecessidade: "Reposição de mobiliário escolar das unidades da rede municipal.",
  justificativa: "Mobiliário atual sem condição de uso, conforme levantamento interno.",
  itens: [{ descricao: "Conjunto aluno (mesa e cadeira)", quantidade: 200, unidade: "conjunto", valorUnitarioEstimado: 400 }],
  dataPrevista: "2027-03-01",
  prioridade: "alta",
  vinculadoPca: true,
};
const cot = (valor: number, tipo: Cotacao["tipo"] = "painel_precos", data = "2026-11-01"): Cotacao => ({ fonte: `Fonte Exemplo ${valor}`, tipo, valor, data });
const cotacoes = [cot(400), cot(410, "contratacao_similar"), cot(420, "fornecedor")];
const precos = analisarPrecos(cotacoes, { hoje });

const insumosEtp: Partial<InsumosEtp> = {
  requisitos: "Conformidade com as normas técnicas aplicáveis.",
  levantamentoMercado: "Consultadas soluções de aquisição e de locação.",
  solucao: "Aquisição com entrega e montagem.",
  parcelamento: "Item único; o parcelamento não traz ganho de escala.",
  resultados: "Salas de aula com mobiliário adequado.",
  providencias: "Indicação de local de entrega.",
  contratacoesCorrelatas: "Não há.",
  impactosAmbientais: "Destinação adequada do mobiliário substituído.",
  viabilidade: "Contratação adequada ao atendimento da necessidade.",
  precos,
};
const insumosTr: Partial<InsumosTr> = {
  prazoVigencia: "12 meses",
  prorrogacao: "Não se aplica",
  modeloExecucao: "Entrega única em até 30 dias.",
  modeloGestao: "Gestor e fiscal designados.",
  medicaoPagamento: "Pagamento após o recebimento definitivo.",
  selecaoFornecedor: "Pregão eletrônico, menor preço.",
  adequacaoOrcamentaria: "Dotação Exemplo 00.000.0000.",
  precos,
};

const sem = (...chaves: (keyof InsumosEtp)[]): Partial<InsumosEtp> =>
  Object.fromEntries(Object.entries(insumosEtp).filter(([k]) => !chaves.includes(k as keyof InsumosEtp)));

const gerado = (doc: Documento, revisao: number): DocumentoGerado =>
  ({ status: statusDocumento(doc), secoes: doc.secoes, pendencias: doc.pendencias, revisao });

// A revisão do processo sobe a cada mudança: DFD salvo (1), cotações analisadas (2), ETP gerado (3).
const vazio: EstadoProcesso = { dfd: null, revisao: 0, cotacoes: 0, analise: null, etp: null, tr: null };
const comDfd: EstadoProcesso = { ...vazio, dfd, revisao: 1 };
const comPrecos: EstadoProcesso = { ...comDfd, cotacoes: cotacoes.length, analise: precos, revisao: 2 };
const etpCompleto = gerarEtp(dfd, insumosEtp);
const comEtp: EstadoProcesso = { ...comPrecos, revisao: 3, etp: gerado(etpCompleto, 3) };
const comTr: EstadoProcesso = { ...comEtp, tr: gerado(gerarTr(etpCompleto, insumosTr), 3) };
/** O ETP foi gerado de novo: a revisão avança e o TR anterior fica para trás. */
const etpRefeito: EstadoProcesso = { ...comTr, revisao: 4, etp: gerado(etpCompleto, 4) };
const situacoes = (e: EstadoProcesso) => andamentoProcesso(e).map((a) => a.situacao);

describe("andamento das etapas", () => {
  it("processo novo: DFD e preços a iniciar, ETP e TR bloqueados", () => {
    expect(situacoes(vazio)).toEqual(["nao_iniciada", "nao_iniciada", "bloqueada", "bloqueada"]);
  });

  it("avança uma etapa por vez até concluir as quatro", () => {
    expect(situacoes(comDfd)).toEqual(["concluida", "nao_iniciada", "bloqueada", "bloqueada"]);
    expect(situacoes(comPrecos)).toEqual(["concluida", "concluida", "nao_iniciada", "bloqueada"]);
    expect(situacoes(comEtp)).toEqual(["concluida", "concluida", "concluida", "nao_iniciada"]);
    expect(situacoes(comTr)).toEqual(["concluida", "concluida", "concluida", "concluida"]);
  });

  it("DFD com pendência bloqueante fica em andamento e segura o ETP", () => {
    const e = { ...comPrecos, dfd: { ...dfd, justificativa: " " } };
    const [etapaDfd, , etapaEtp] = andamentoProcesso(e);
    expect(etapaDfd?.situacao).toBe("em_andamento");
    expect(etapaDfd?.bloqueios.map((p) => p.campo)).toEqual(["justificativa"]);
    expect(etapaEtp?.situacao).toBe("bloqueada");
  });

  it("toda pendência bloqueante traz fundamento legal", () => {
    for (const e of [vazio, comDfd, comPrecos, { ...comPrecos, dfd: { ...dfd, itens: [] } }]) {
      for (const etapa of andamentoProcesso(e)) {
        for (const p of etapa.bloqueios) expect(p.fundamento).toMatch(/^Lei 14\.133\/2021, art\. /);
      }
    }
  });

  it("cotações sem valor aproveitável deixam a pesquisa em andamento", () => {
    const analise = analisarPrecos([cot(400, "fornecedor", "2024-01-01")], { hoje });
    const [, etapaPrecos] = andamentoProcesso({ ...comDfd, cotacoes: 1, analise });
    expect(analise.estimativa).toBeNull();
    expect(etapaPrecos?.situacao).toBe("em_andamento");
    expect(etapaPrecos?.bloqueios).toHaveLength(1);
  });

  it("alertas da análise viram avisos, sem bloquear a etapa", () => {
    const analise = analisarPrecos([cot(400, "fornecedor"), cot(410, "fornecedor")], { hoje });
    const [, etapaPrecos] = andamentoProcesso({ ...comDfd, cotacoes: 2, analise });
    expect(etapaPrecos?.situacao).toBe("concluida");
    expect(etapaPrecos?.avisos.length).toBeGreaterThan(0);
    expect(etapaPrecos?.avisos.every((p) => !p.bloqueante)).toBe(true);
  });
});

describe("geração do ETP", () => {
  it("não gera sem DFD nem com DFD pendente", () => {
    expect(impedimentosEtp(vazio).map((p) => p.campo)).toEqual(["DFD", "precos"]);
    expect(impedimentosEtp({ ...comPrecos, dfd: { ...dfd, descricaoNecessidade: "" } }).map((p) => p.campo)).toEqual(["DFD"]);
  });

  it("não gera sem estimativa de preços", () => {
    expect(impedimentosEtp(comDfd).map((p) => p.campo)).toEqual(["precos"]);
    expect(impedimentosEtp(comPrecos)).toEqual([]);
  });

  it("só é concluído com os incisos I, IV, VI, VIII e XIII preenchidos", () => {
    expect(INCISOS_OBRIGATORIOS_ETP).toEqual(["I", "IV", "VI", "VIII", "XIII"]);
    expect(incisosObrigatoriosPendentes(etpCompleto)).toEqual([]);
    expect(statusDocumento(etpCompleto)).toBe("concluido");

    const semDois = gerarEtp(dfd, sem("parcelamento", "viabilidade"));
    expect(incisosObrigatoriosPendentes(semDois)).toEqual(["VIII", "XIII"]);
    expect(statusDocumento(semDois)).toBe("rascunho");
  });

  it("no motor genérico, inciso não obrigatório vazio é só ponto de atenção", () => {
    const etp = gerarEtp(dfd, sem("impactosAmbientais"));
    expect(etp.pendencias.some((p) => p.campo === "ETP.XII" && !p.bloqueante)).toBe(true);
    expect(statusDocumento(etp)).toBe("concluido");
  });

  it("art. 18, §2º: na fase preparatória, inciso não obrigatório sem texto nem justificativa segura o ETP em rascunho", () => {
    const etp = gerarEtpDaFase(dfd, sem("impactosAmbientais", "providencias"));
    expect(incisosSemJustificativa(etp)).toEqual(["X", "XII"]);
    const bloqueios = etp.pendencias.filter((p) => p.bloqueante);
    expect(bloqueios.map((p) => p.campo)).toEqual(["ETP.X", "ETP.XII"]);
    for (const p of bloqueios) {
      expect(p.fundamento).toBe("Lei 14.133/2021, art. 18, §2º");
      expect(p.mensagem).toContain("art. 18, §2º");
    }
    expect(statusDocumento(etp)).toBe("rascunho");
    const [impedimento] = impedimentosTr({ ...comPrecos, revisao: 3, etp: gerado(etp, 3) });
    expect(impedimento?.mensagem).toContain("Incisos sem conteúdo nem justificativa: X, XII.");
    expect(impedimento?.fundamento).toBe("Lei 14.133/2021, art. 18, §2º");
  });

  it("art. 18, §2º: a justificativa de não contemplação conclui o ETP e fica registrada na seção", () => {
    const etp = gerarEtpDaFase(dfd, {
      ...sem("impactosAmbientais", "providencias"),
      justificativas: { X: "Não há providência prévia a adotar.", XII: " Objeto sem impacto ambiental relevante. " },
    });
    expect(statusDocumento(etp)).toBe("concluido");
    expect(incisosSemJustificativa(etp)).toEqual([]);
    const xii = etp.secoes.find((s) => s.id === "XII");
    expect(xii).toMatchObject({ pendente: false, justificada: true });
    expect(xii?.texto).toBe("Não contemplado neste estudo. Justificativa: Objeto sem impacto ambiental relevante.");
    expect(etp.pendencias.some((p) => p.campo === "ETP.XII")).toBe(false);
  });

  it("art. 18, §2º: justificativa não substitui inciso obrigatório nem texto já preenchido", () => {
    const etp = gerarEtpDaFase(dfd, { ...sem("viabilidade"), justificativas: { XIII: "Dispensado.", III: "Ignorada." } });
    expect(incisosObrigatoriosPendentes(etp)).toEqual(["XIII"]);
    expect(statusDocumento(etp)).toBe("rascunho");
    expect(etp.secoes.find((s) => s.id === "III")?.texto).toBe(insumosEtp.requisitos);
  });

  it("art. 18, §2º: justificativa em branco não vale", () => {
    const etp = gerarEtpDaFase(dfd, { ...sem("resultados"), justificativas: { IX: "   " } });
    expect(incisosSemJustificativa(etp)).toEqual(["IX"]);
    expect(statusDocumento(etp)).toBe("rascunho");
  });

  it("inciso apenas justificado não vira conteúdo do TR", () => {
    const etp = gerarEtpDaFase(dfd, { ...sem("requisitos"), justificativas: { III: "Sem requisito específico nesta etapa." } });
    expect(statusDocumento(etp)).toBe("concluido");
    const tr = gerarTr(etp, insumosTr);
    expect(tr.pendencias.filter((p) => p.bloqueante).map((p) => p.campo)).toEqual(["TR.d"]);
  });

  it("a atualidade vem da revisão do processo, não do relógio", () => {
    // Duas gravações no mesmo milissegundo (ou com relógios fora de ordem) têm revisões diferentes.
    expect(etpDesatualizado({ ...comPrecos, revisao: 3, etp: gerado(etpCompleto, 3) })).toBe(false);
    expect(etpDesatualizado({ ...comPrecos, revisao: 4, etp: gerado(etpCompleto, 3) })).toBe(true);
    // Sem ETP não há o que desatualizar.
    expect(etpDesatualizado({ ...comPrecos, revisao: 9 })).toBe(false);
    // TR gerado numa revisão anterior à do ETP vigente fica para trás, mesmo com o ETP atual.
    expect(etpDesatualizado(etpRefeito)).toBe(false);
    expect(trDesatualizado(etpRefeito)).toBe(true);
    expect(trDesatualizado({ ...etpRefeito, tr: gerado(gerarTr(etpCompleto, insumosTr), 4) })).toBe(false);
  });

  it("fica desatualizado quando o DFD ou os preços mudam depois da geração", () => {
    expect(etpDesatualizado(comEtp)).toBe(false);
    expect(etpDesatualizado({ ...comEtp, revisao: 4 })).toBe(true);
    expect(etpDesatualizado({ ...comEtp, revisao: 4 })).toBe(true);
    expect(situacoes({ ...comEtp, revisao: 4 })[2]).toBe("desatualizada");
  });
});

describe("geração do TR", () => {
  it("não gera TR sem ETP", () => {
    const [p] = impedimentosTr(comPrecos);
    expect(p?.bloqueante).toBe(true);
    expect(p?.mensagem).toContain("Gere o ETP antes do TR");
    expect(p?.fundamento).toContain("art. 6º, XXIII");
  });

  it("não gera TR com ETP em rascunho e diz quais incisos faltam", () => {
    const rascunho = gerado(gerarEtp(dfd, sem("viabilidade")), 3);
    const [p] = impedimentosTr({ ...comPrecos, revisao: 3, etp: rascunho });
    expect(p?.mensagem).toContain("XIII");
    expect(p?.fundamento).toBe("Lei 14.133/2021, art. 18, §2º");
  });

  it("não gera TR com ETP desatualizado", () => {
    expect(impedimentosTr({ ...comEtp, revisao: 4 })).toHaveLength(1);
    expect(impedimentosTr(comEtp)).toEqual([]);
  });

  it("TR sem as alíneas de execução, gestão, pagamento, seleção e orçamento fica em rascunho", () => {
    const tr = gerarTr(etpCompleto, { precos });
    expect(tr.pendencias.filter((p) => p.bloqueante).map((p) => p.campo)).toEqual(["TR.e", "TR.f", "TR.g", "TR.h", "TR.j"]);
    expect(statusDocumento(tr)).toBe("rascunho");
    expect(situacoes({ ...comEtp, tr: gerado(tr, 3) })[3]).toBe("em_andamento");
  });

  it("fica desatualizado quando o ETP é gerado de novo", () => {
    expect(trDesatualizado(comTr)).toBe(false);
    expect(trDesatualizado(etpRefeito)).toBe(true);
    expect(situacoes(etpRefeito)[3]).toBe("desatualizada");
    expect(trDesatualizado({ ...comTr, revisao: 4 })).toBe(true);
  });

  it("etapa desatualizada aponta um único bloqueio: o que refazer primeiro", () => {
    const [, , etapaEtp, etapaTr] = andamentoProcesso({ ...comTr, revisao: 4 });
    expect(etapaEtp?.bloqueios.map((p) => p.mensagem)).toEqual(["O DFD ou a pesquisa de preços mudou depois da geração. Gere o ETP novamente."]);
    expect(etapaTr?.bloqueios.map((p) => p.mensagem)).toEqual(["O DFD ou a pesquisa de preços mudou depois do ETP. Gere o ETP novamente antes do TR."]);
    const [, , , soTr] = andamentoProcesso(etpRefeito);
    expect(soTr?.bloqueios.map((p) => p.mensagem)).toEqual(["O ETP mudou depois da geração. Gere o TR novamente."]);
  });
});

describe("vínculo com a licitação", () => {
  it("exige TR concluído e atual", () => {
    expect(impedimentosVinculo(comEtp)).toHaveLength(1);
    expect(impedimentosVinculo({ ...comEtp, tr: gerado(gerarTr(etpCompleto, { precos }), 3) })).toHaveLength(1);
    expect(impedimentosVinculo(etpRefeito)).toHaveLength(1);
    expect(impedimentosVinculo(comTr)).toEqual([]);
  });
});

describe("vínculo: exclusividade e congelamento", () => {
  const base = { processo: "processo-a", licitacaoAtual: null, licitacaoAlvo: "licitacao-1", processoQueJaUsa: null };

  it("aceita vincular licitação livre e repetir o próprio vínculo", () => {
    expect(recusaDoVinculo(base)).toBeNull();
    expect(recusaDoVinculo({ ...base, licitacaoAtual: "licitacao-1", processoQueJaUsa: "processo-a" })).toBeNull();
  });

  it("recusa licitação já vinculada a outro processo", () => {
    expect(recusaDoVinculo({ ...base, processoQueJaUsa: "processo-b" })).toContain("já está vinculada a outro processo");
  });

  it("recusa trocar de licitação sem desvincular antes", () => {
    expect(recusaDoVinculo({ ...base, licitacaoAtual: "licitacao-2" })).toContain("Desvincule antes");
  });

  it("processo vinculado não aceita edição de DFD, cotações, ETP e TR até desvincular", () => {
    expect(edicaoBloqueadaPorVinculo(null)).toBeNull();
    expect(edicaoBloqueadaPorVinculo(undefined)).toBeNull();
    expect(edicaoBloqueadaPorVinculo("licitacao-1")).toBe(MENSAGEM_PROCESSO_VINCULADO);
    expect(MENSAGEM_PROCESSO_VINCULADO).toContain("Desvincule a licitação antes de editar");
  });
});

describe("pesquisa de preços por item do DFD", () => {
  const itens = [
    { descricao: "Conjunto aluno (mesa e cadeira)", quantidade: 200, unidade: "conjunto" },
    { descricao: "Armário de aço", quantidade: 12.5, unidade: "un" },
  ];
  const doItem = (item: number, ...valores: number[]): CotacaoItem[] => valores.map((v) => ({ ...cot(v), item }));
  const todas = [...doItem(0, 400, 410, 420), ...doItem(1, 900, 1000.1, 1100)];
  const dfdDois: Dfd = { ...dfd, itens };

  it("analisa cada item com as próprias cotações e soma quantidade × referência", () => {
    const a = analisarPrecosPorItem(itens, todas, { hoje });
    expect(a.itens.map((i) => i.analise?.estimativa)).toEqual([410, 1000.1]);
    expect(a.itens.map((i) => i.analise?.consideradas.length)).toEqual([3, 3]);
    expect(a.itens.map((i) => i.valorTotal)).toEqual([82000, 12501.25]);
    expect(a.valorTotal).toBe(94501.25);
    expect(a.metodo).toBe("mediana");
  });

  it("cotação de um item não contamina a análise do outro", () => {
    // Juntas, 400 e 1.100 seriam outliers uma da outra; separadas por item, todas valem.
    const a = analisarPrecosPorItem(itens, todas, { hoje });
    expect(a.itens.flatMap((i) => i.analise?.excluidas ?? [])).toEqual([]);
    expect(analisarPrecos(todas, { hoje }).excluidas.length).toBeGreaterThan(0);
  });

  it("respeita o método escolhido em todos os itens", () => {
    const a = analisarPrecosPorItem(itens, todas, { hoje, metodo: "menor" });
    expect(a.itens.map((i) => i.analise?.estimativa)).toEqual([400, 900]);
    expect(a.valorTotal).toBe(400 * 200 + 900 * 12.5);
  });

  it("item sem cotação ou sem quantidade deixa o total em aberto e segura o ETP", () => {
    const semSegundo = analisarPrecosPorItem(itens, doItem(0, 400, 410, 420), { hoje });
    expect(semSegundo.itens[1]).toMatchObject({ analise: null, valorTotal: null });
    expect(semSegundo.valorTotal).toBeNull();
    expect(semSegundo.alertas).toContain("Item 2 sem cotação registrada.");
    const estado: EstadoProcesso = { ...comDfd, dfd: dfdDois, cotacoes: 3, analise: { estimativa: semSegundo.valorTotal, alertas: semSegundo.alertas } };
    expect(impedimentosEtp(estado).map((p) => p.campo)).toEqual(["precos"]);
    expect(andamentoProcesso(estado)[1]?.situacao).toBe("em_andamento");

    const semQuantidade = analisarPrecosPorItem([{ descricao: "Objeto Exemplo", quantidade: 0, unidade: "" }], doItem(0, 400, 410, 420), { hoje });
    expect(semQuantidade.itens[0]?.analise?.estimativa).toBe(410);
    expect(semQuantidade.valorTotal).toBeNull();
  });

  it("identifica o item nos alertas e desconsidera cotação de item inexistente", () => {
    const a = analisarPrecosPorItem(itens, [...doItem(0, 400, 410, 420), ...doItem(1, 900), ...doItem(5, 1)], { hoje });
    expect(a.alertas.some((x) => x.startsWith("Item 2: Menos de 3 cotações válidas"))).toBe(true);
    expect(a.alertas.some((x) => x.includes("item que não existe no DFD"))).toBe(true);
    expect(a.itens).toHaveLength(2);
  });

  it("arredonda cada item em centavos antes de somar", () => {
    const a = analisarPrecosPorItem([{ descricao: "Item Exemplo", quantidade: 3, unidade: "un" }], doItem(0, 0.33, 0.34), { hoje });
    expect(a.itens[0]?.analise?.estimativa).toBeCloseTo(0.335);
    expect(a.valorTotal).toBe(1.01);
  });

  it("leva a memória por item e o valor total ao inciso VI do ETP e à alínea i do TR", () => {
    const precosPorItem = analisarPrecosPorItem(itens, todas, { hoje });
    const etp = gerarEtpDaFase(dfdDois, { ...sem("precos"), precosPorItem });
    const vi = etp.secoes.find((s) => s.id === "VI");
    expect(vi?.pendente).toBe(false);
    expect(vi?.texto).toContain("Item 1 — Conjunto aluno (mesa e cadeira): 200 conjunto × R$ 410,00 = R$ 82.000,00.");
    expect(vi?.texto).toContain("Item 2 — Armário de aço: 12,5 un × R$ 1.000,10 = R$ 12.501,25.");
    expect(vi?.texto).toContain("Valor total estimado da contratação: R$ 94.501,25.");
    expect(statusDocumento(etp)).toBe("concluido");

    const { precos: _unitario, ...semPrecos } = insumosTr;
    const tr = gerarTr(etp, { ...semPrecos, precosPorItem });
    const i = tr.secoes.find((s) => s.id === "i");
    expect(i?.texto).toContain("Valor total estimado da contratação: R$ 94.501,25.");
    expect(i?.texto).toContain("Item 2 — Armário de aço");
    // Sem a análise nos insumos do TR, a alínea i herda o inciso VI do ETP.
    expect(gerarTr(etp, semPrecos).secoes.find((s) => s.id === "i")?.texto).toBe(vi?.texto);
  });

  it("sem valor total, o inciso VI fica pendente", () => {
    const parcial = analisarPrecosPorItem(itens, doItem(0, 400, 410, 420), { hoje });
    expect(textoPrecosPorItem(parcial)).toBeUndefined();
    const etp = gerarEtpDaFase(dfdDois, { ...sem("precos"), precosPorItem: parcial });
    expect(incisosObrigatoriosPendentes(etp)).toEqual(["VI"]);
  });

  it("a cotação precisa apontar para um item existente do DFD", () => {
    expect(validarItemCotacao(0, 2)).toBeNull();
    expect(validarItemCotacao(1, 2)).toBeNull();
    expect(validarItemCotacao(2, 2)).toBe("Item do DFD inválido para a cotação.");
    expect(validarItemCotacao(-1, 2)).not.toBeNull();
    expect(validarItemCotacao(0.5, 2)).not.toBeNull();
    expect(validarItemCotacao(Number.NaN, 2)).not.toBeNull();
    // Antes do DFD existe só o objeto do item do PCA.
    expect(validarItemCotacao(0, 0)).toBeNull();
    expect(validarItemCotacao(1, 0)).not.toBeNull();
  });

  it("reduzir a lista do DFD não pode deixar cotação sem item", () => {
    expect(cotacoesSemItem([0, 1, 1, 2], 3)).toEqual([]);
    expect(cotacoesSemItem([0, 2, 1, 2, 4], 2)).toEqual([2, 4]);
    expect(cotacoesSemItem([0], 0)).toEqual([]);
  });
});

describe("cotações", () => {
  const entrada = { fonte: " Fornecedor Exemplo Ltda. ", tipo: "fornecedor", valor: 410.5, data: "2026-11-20" };

  it("aceita cotação válida e apara a fonte", () => {
    expect(validarCotacao(entrada, hoje)).toEqual({ cotacao: { fonte: "Fornecedor Exemplo Ltda.", tipo: "fornecedor", valor: 410.5, data: "2026-11-20" } });
  });

  it("recusa fonte vazia, tipo desconhecido, valor não positivo e data inválida ou futura", () => {
    const erro = (o: Partial<typeof entrada>) => "erro" in validarCotacao({ ...entrada, ...o }, hoje);
    expect(erro({ fonte: "  " })).toBe(true);
    expect(erro({ tipo: "boca_a_boca" })).toBe(true);
    expect(erro({ valor: 0 })).toBe(true);
    expect(erro({ valor: Number.NaN })).toBe(true);
    expect(erro({ data: "2026-02-30" })).toBe(true);
    expect(erro({ data: "2026-12-10" })).toBe(true);
    expect(erro({ data: hoje })).toBe(false);
  });

  it("cada tipo de fonte corresponde a um inciso do art. 23, §1º", () => {
    expect(FONTES_PRECO.map((f) => f.fundamento)).toEqual(["I", "II", "III", "IV", "V"].map((i) => `art. 23, §1º, ${i}`));
  });

  it("avisa sobre orçamento de fornecedor com mais de 6 meses", () => {
    expect(avisosPrazoFornecedor([cot(400, "fornecedor", "2026-06-09")], hoje)).toEqual([]);
    expect(avisosPrazoFornecedor([cot(400, "fornecedor", "2026-06-08")], hoje)).toHaveLength(1);
    expect(avisosPrazoFornecedor([cot(400, "painel_precos", "2025-01-01")], hoje)).toEqual([]);
    expect(avisosPrazoFornecedor([cot(400, "fornecedor", "2026-02-28")], "2026-08-31")).toEqual([]);
    expect(avisosPrazoFornecedor([cot(400, "fornecedor", "2026-02-27")], "2026-08-31")).toHaveLength(1);
  });
});
