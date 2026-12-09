import { describe, expect, it } from "vitest";
import {
  analisarPrecos, andamentoProcesso, avisosPrazoFornecedor, etpDesatualizado, gerarEtp, gerarTr,
  impedimentosEtp, impedimentosTr, impedimentosVinculo, incisosObrigatoriosPendentes, statusDocumento,
  trDesatualizado, validarCotacao, FONTES_PRECO, INCISOS_OBRIGATORIOS_ETP,
  type Cotacao, type Dfd, type DocumentoGerado, type Documento, type EstadoProcesso, type InsumosEtp, type InsumosTr,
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

const gerado = (doc: Documento, geradoEm: number): DocumentoGerado =>
  ({ status: statusDocumento(doc), secoes: doc.secoes, pendencias: doc.pendencias, geradoEm });

const vazio: EstadoProcesso = { dfd: null, dfdSalvoEm: null, cotacoes: 0, analise: null, analiseEm: null, etp: null, tr: null };
const comDfd: EstadoProcesso = { ...vazio, dfd, dfdSalvoEm: 100 };
const comPrecos: EstadoProcesso = { ...comDfd, cotacoes: cotacoes.length, analise: precos, analiseEm: 200 };
const etpCompleto = gerarEtp(dfd, insumosEtp);
const comEtp: EstadoProcesso = { ...comPrecos, etp: gerado(etpCompleto, 300) };
const comTr: EstadoProcesso = { ...comEtp, tr: gerado(gerarTr(etpCompleto, insumosTr), 400) };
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
    const [, etapaPrecos] = andamentoProcesso({ ...comDfd, cotacoes: 1, analise, analiseEm: 200 });
    expect(analise.estimativa).toBeNull();
    expect(etapaPrecos?.situacao).toBe("em_andamento");
    expect(etapaPrecos?.bloqueios).toHaveLength(1);
  });

  it("alertas da análise viram avisos, sem bloquear a etapa", () => {
    const analise = analisarPrecos([cot(400, "fornecedor"), cot(410, "fornecedor")], { hoje });
    const [, etapaPrecos] = andamentoProcesso({ ...comDfd, cotacoes: 2, analise, analiseEm: 200 });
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

  it("inciso não obrigatório vazio pede justificativa, mas não impede a conclusão", () => {
    const etp = gerarEtp(dfd, sem("impactosAmbientais"));
    expect(etp.pendencias.some((p) => p.campo === "ETP.XII" && !p.bloqueante)).toBe(true);
    expect(statusDocumento(etp)).toBe("concluido");
  });

  it("fica desatualizado quando o DFD ou os preços mudam depois da geração", () => {
    expect(etpDesatualizado(comEtp)).toBe(false);
    expect(etpDesatualizado({ ...comEtp, dfdSalvoEm: 301 })).toBe(true);
    expect(etpDesatualizado({ ...comEtp, analiseEm: 301 })).toBe(true);
    expect(situacoes({ ...comEtp, analiseEm: 301 })[2]).toBe("desatualizada");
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
    const rascunho = gerado(gerarEtp(dfd, sem("viabilidade")), 300);
    const [p] = impedimentosTr({ ...comPrecos, etp: rascunho });
    expect(p?.mensagem).toContain("XIII");
    expect(p?.fundamento).toBe("Lei 14.133/2021, art. 18, §2º");
  });

  it("não gera TR com ETP desatualizado", () => {
    expect(impedimentosTr({ ...comEtp, dfdSalvoEm: 301 })).toHaveLength(1);
    expect(impedimentosTr(comEtp)).toEqual([]);
  });

  it("TR sem as alíneas de execução, gestão, pagamento, seleção e orçamento fica em rascunho", () => {
    const tr = gerarTr(etpCompleto, { precos });
    expect(tr.pendencias.filter((p) => p.bloqueante).map((p) => p.campo)).toEqual(["TR.e", "TR.f", "TR.g", "TR.h", "TR.j"]);
    expect(statusDocumento(tr)).toBe("rascunho");
    expect(situacoes({ ...comEtp, tr: gerado(tr, 400) })[3]).toBe("em_andamento");
  });

  it("fica desatualizado quando o ETP é gerado de novo", () => {
    expect(trDesatualizado(comTr)).toBe(false);
    const novoEtp = { ...comTr, etp: gerado(etpCompleto, 500) };
    expect(trDesatualizado(novoEtp)).toBe(true);
    expect(situacoes(novoEtp)[3]).toBe("desatualizada");
    expect(trDesatualizado({ ...comTr, dfdSalvoEm: 500 })).toBe(true);
  });

  it("etapa desatualizada aponta um único bloqueio: o que refazer primeiro", () => {
    const [, , etapaEtp, etapaTr] = andamentoProcesso({ ...comTr, dfdSalvoEm: 500 });
    expect(etapaEtp?.bloqueios.map((p) => p.mensagem)).toEqual(["O DFD ou a pesquisa de preços mudou depois da geração. Gere o ETP novamente."]);
    expect(etapaTr?.bloqueios.map((p) => p.mensagem)).toEqual(["O DFD ou a pesquisa de preços mudou depois do ETP. Gere o ETP novamente antes do TR."]);
    const [, , , soTr] = andamentoProcesso({ ...comTr, etp: gerado(etpCompleto, 500) });
    expect(soTr?.bloqueios.map((p) => p.mensagem)).toEqual(["O ETP mudou depois da geração. Gere o TR novamente."]);
  });
});

describe("vínculo com a licitação", () => {
  it("exige TR concluído e atual", () => {
    expect(impedimentosVinculo(comEtp)).toHaveLength(1);
    expect(impedimentosVinculo({ ...comEtp, tr: gerado(gerarTr(etpCompleto, { precos }), 400) })).toHaveLength(1);
    expect(impedimentosVinculo({ ...comTr, etp: gerado(etpCompleto, 500) })).toHaveLength(1);
    expect(impedimentosVinculo(comTr)).toEqual([]);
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
