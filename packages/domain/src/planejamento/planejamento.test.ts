import { describe, it, expect } from "vitest";
import {
  riscoInexecucaoPca, validarDfd, analisarPrecos, subtrairMeses, gerarEtp, gerarTr, documentoParaMarkdown,
  brl, diasEntre, dataValida, type ItemPca, type Cotacao, type Dfd,
} from "./index";
import { demo } from "./demo";

const item = (o: Partial<ItemPca>): ItemPca => ({
  id: "x", descricao: "d", quantidade: 1, unidade: "un", valorEstimado: 100,
  unidadeRequisitante: "u", dataPrevista: "2027-12-31", prioridade: "media", ...o,
});
const cot = (valor: number, tipo: Cotacao["tipo"] = "painel_precos", data = "2026-11-01"): Cotacao => ({ fonte: `f${valor}`, tipo, valor, data });

describe("utilitários", () => {
  it("diasEntre, dataValida e brl", () => {
    expect(diasEntre("2026-01-01", "2026-03-02")).toBe(60);
    expect(dataValida("2026-02-30")).toBe(false);
    expect(dataValida("2026-02-28")).toBe(true);
    expect(brl(1234567.5)).toBe("R$ 1.234.567,50");
  });
});

describe("riscoInexecucaoPca", () => {
  const hoje = "2026-12-02";
  it("classifica as quatro situações", () => {
    const r = riscoInexecucaoPca([
      item({ id: "a", dataPrevista: "2026-11-01" }),
      item({ id: "b", dataPrevista: "2027-01-15" }),
      item({ id: "c", dataPrevista: "2027-06-01" }),
      item({ id: "d", dataPrevista: "2026-01-01", processoIniciado: true }),
    ], hoje);
    const m = Object.fromEntries(r.itens.map((i) => [i.item.id, i.situacao]));
    expect(m).toEqual({ a: "atrasado", b: "atencao", c: "no_prazo", d: "iniciado" });
  });
  it("limite de 60 dias é inclusivo e 61 está no prazo", () => {
    const r = riscoInexecucaoPca([item({ id: "a", dataPrevista: "2027-01-31" }), item({ id: "b", dataPrevista: "2027-02-01" })], hoje);
    expect(r.itens.find((i) => i.item.id === "a")?.situacao).toBe("atencao");
    expect(r.itens.find((i) => i.item.id === "b")?.situacao).toBe("no_prazo");
  });
  it("data prevista igual a hoje é atenção, não atraso", () => {
    expect(riscoInexecucaoPca([item({ dataPrevista: hoje })], hoje).itens[0]?.situacao).toBe("atencao");
  });
  it("ordena por risco", () => {
    const r = riscoInexecucaoPca([
      item({ id: "ini", processoIniciado: true }), item({ id: "ok" }),
      item({ id: "at", dataPrevista: "2027-01-10" }), item({ id: "atr", dataPrevista: "2026-10-01" }),
    ], hoje);
    expect(r.itens.map((i) => i.item.id)).toEqual(["atr", "at", "ok", "ini"]);
  });
  it("calcula totais percentuais", () => {
    const r = riscoInexecucaoPca([
      item({ valorEstimado: 300, dataPrevista: "2026-10-01" }),
      item({ valorEstimado: 100 }),
      item({ valorEstimado: 100, processoIniciado: true }),
      item({ valorEstimado: 100, processoIniciado: true }),
    ], hoje);
    expect(r.percentualValorEmRisco).toBeCloseTo(50);
    expect(r.percentualItensIniciados).toBeCloseTo(50);
  });
  it("lista vazia não divide por zero", () => {
    const r = riscoInexecucaoPca([], hoje);
    expect(r.percentualValorEmRisco).toBe(0);
    expect(r.percentualItensIniciados).toBe(0);
  });
  it("janela é parametrizável", () => {
    const r = riscoInexecucaoPca([item({ dataPrevista: "2027-03-01" })], hoje, 120);
    expect(r.itens[0]?.situacao).toBe("atencao");
  });
  it("demo: merenda e transporte atrasados, medicamentos iniciados", () => {
    const r = riscoInexecucaoPca(demo.pca, demo.hoje);
    const m = Object.fromEntries(r.itens.map((i) => [i.item.id, i.situacao]));
    expect(m["PCA-001"]).toBe("atrasado");
    expect(m["PCA-006"]).toBe("atrasado");
    expect(m["PCA-003"]).toBe("iniciado");
    expect(r.aviso).toContain("Requer revisão humana");
  });
});

describe("validarDfd", () => {
  it("DFD completo da demo só tem pendência não bloqueante", () => {
    const p = validarDfd(demo.dfd);
    expect(p.some((x) => x.bloqueante)).toBe(false);
    expect(p.some((x) => x.campo === "itens[2].valorUnitarioEstimado")).toBe(true);
  });
  it("campos vazios são bloqueantes", () => {
    const d: Dfd = { ...demo.dfd, responsavel: " ", justificativa: "", itens: [] };
    const campos = validarDfd(d).filter((x) => x.bloqueante).map((x) => x.campo);
    expect(campos).toEqual(expect.arrayContaining(["responsavel", "justificativa", "itens"]));
  });
  it("vinculado ao PCA sem itemPcaId é bloqueante", () => {
    const { itemPcaId: _i, ...resto } = demo.dfd;
    expect(validarDfd(resto).find((x) => x.campo === "itemPcaId")?.bloqueante).toBe(true);
  });
  it("fora do PCA gera aviso não bloqueante", () => {
    const { itemPcaId: _i, ...resto } = demo.dfd;
    const p = validarDfd({ ...resto, vinculadoPca: false });
    expect(p.find((x) => x.campo === "vinculadoPca")?.bloqueante).toBe(false);
  });
  it("quantidade zero e data inválida", () => {
    const d: Dfd = { ...demo.dfd, dataPrevista: "2027-13-01", itens: [{ descricao: "a", quantidade: 0, unidade: "un" }] };
    const campos = validarDfd(d).filter((x) => x.bloqueante).map((x) => x.campo);
    expect(campos).toEqual(expect.arrayContaining(["dataPrevista", "itens[0].quantidade"]));
  });
});

describe("analisarPrecos", () => {
  const hoje = "2026-12-02";
  it("demo: exclui outlier e vencida, mantém 3", () => {
    const a = analisarPrecos(demo.cotacoes, { hoje });
    expect(a.consideradas).toHaveLength(3);
    expect(a.excluidas.map((e) => e.motivo).sort()).toEqual(["outlier_acima", "vencida"]);
    expect(a.estimativa).toBe(3800);
    expect(a.alertas.some((x) => x.includes("art. 23, §1º, IV"))).toBe(true);
  });
  it("métodos média, mediana e menor", () => {
    const c = [cot(100), cot(110), cot(120)];
    expect(analisarPrecos(c, { hoje, metodo: "media" }).estimativa).toBeCloseTo(110);
    expect(analisarPrecos(c, { hoje, metodo: "mediana" }).estimativa).toBe(110);
    expect(analisarPrecos(c, { hoje, metodo: "menor" }).estimativa).toBe(100);
  });
  it("mediana de quantidade par", () => {
    expect(analisarPrecos([cot(100), cot(110), cot(120), cot(130)], { hoje }).mediana).toBe(115);
  });
  it("outlier abaixo", () => {
    const a = analisarPrecos([cot(100), cot(105), cot(95), cot(20)], { hoje });
    expect(a.excluidas[0]?.motivo).toBe("outlier_abaixo");
  });
  it("limites de outlier parametrizáveis", () => {
    const c = [cot(100), cot(100), cot(100), cot(140)];
    expect(analisarPrecos(c, { hoje }).excluidas).toHaveLength(0);
    expect(analisarPrecos(c, { hoje, limiteAcima: 0.3 }).excluidas).toHaveLength(1);
  });
  it("alerta com menos de 3 cotações", () => {
    const a = analisarPrecos([cot(100), cot(110)], { hoje });
    expect(a.alertas.some((x) => x.includes("Menos de 3"))).toBe(true);
  });
  it("cotação de fornecedor com mais de 1 ano é excluída; painel antigo não", () => {
    const a = analisarPrecos([cot(100, "fornecedor", "2025-11-01"), cot(100, "painel_precos", "2020-01-01"), cot(101), cot(99)], { hoje });
    expect(a.excluidas).toHaveLength(1);
    expect(a.excluidas[0]?.motivo).toBe("vencida");
  });
  it("validade da contratação similar parametrizável", () => {
    const c = [cot(100, "contratacao_similar", "2026-01-01"), cot(100), cot(100)];
    expect(analisarPrecos(c, { hoje }).excluidas).toHaveLength(0);
    expect(analisarPrecos(c, { hoje, validadeDias: 100 }).excluidas).toHaveLength(1);
  });
  it("orçamento de fornecedor: até 6 meses antes da divulgação do edital (art. 23, §1º, IV)", () => {
    const c = [cot(100, "fornecedor", "2026-07-01"), cot(100, "fornecedor", "2026-05-20"), cot(100), cot(100)];
    const a = analisarPrecos(c, { hoje });
    expect(a.excluidas.map((e) => e.cotacao.data)).toEqual(["2026-05-20"]);
    expect(a.alertas.some((x) => x.includes("6 meses") && x.includes("Data de divulgação não informada"))).toBe(true);
  });
  it("orçamento de fornecedor contado a partir da data de divulgação informada", () => {
    const c = [cot(100, "fornecedor", "2026-07-01"), cot(100), cot(100)];
    const a = analisarPrecos(c, { hoje, dataDivulgacao: "2027-02-15" });
    expect(a.excluidas).toHaveLength(1);
    expect(a.alertas.some((x) => x.includes("Data de divulgação não informada"))).toBe(false);
  });
  it("subtrairMeses respeita o fim do mês", () => {
    expect(subtrairMeses("2026-08-31", 6)).toBe("2026-02-28");
    expect(subtrairMeses("2026-03-15", 6)).toBe("2025-09-15");
  });
  it("alerta de CV acima de 25%", () => {
    const a = analisarPrecos([cot(100), cot(140), cot(60), cot(150), cot(70)], { hoje, limiteAcima: 5, limiteAbaixo: 1 });
    expect(a.coeficienteVariacao).toBeGreaterThan(25);
    expect(a.alertas.some((x) => x.includes("variação"))).toBe(true);
  });
  it("CV baixo não gera alerta", () => {
    const a = analisarPrecos([cot(100), cot(101), cot(99)], { hoje });
    expect(a.coeficienteVariacao).toBeLessThan(5);
    expect(a.alertas).toHaveLength(0);
  });
  it("alerta quando só há fornecedores", () => {
    const a = analisarPrecos([cot(100, "fornecedor"), cot(101, "fornecedor"), cot(99, "fornecedor")], { hoje });
    expect(a.alertas.some((x) => x.includes("art. 23"))).toBe(true);
  });
  it("sem cotações retorna estimativa nula", () => {
    const a = analisarPrecos([], { hoje });
    expect(a.estimativa).toBeNull();
    expect(a.alertas.length).toBeGreaterThan(0);
  });
  it("cita fundamento e conferência municipal", () => {
    const a = analisarPrecos([cot(1)], { hoje });
    expect(a.fundamento).toContain("art. 23");
    expect(a.fundamento).toContain("IN SEGES");
    expect(a.fundamento).toContain("regulamento municipal");
    expect(a.criterios).toContain("parametrizável");
  });
});

describe("gerarEtp", () => {
  const precos = analisarPrecos(demo.cotacoes, { hoje: demo.hoje });
  it("tem 13 seções I a XIII, 5 obrigatórias", () => {
    const e = gerarEtp(demo.dfd);
    expect(e.secoes.map((s) => s.id)).toEqual(["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII"]);
    expect(e.secoes.filter((s) => s.obrigatoria).map((s) => s.id)).toEqual(["I", "IV", "VI", "VIII", "XIII"]);
  });
  it("obrigatória faltante gera pendência bloqueante com [PREENCHER]", () => {
    const e = gerarEtp(demo.dfd);
    const p = e.pendencias.find((x) => x.campo === "ETP.VIII");
    expect(p?.bloqueante).toBe(true);
    expect(p?.fundamento).toContain("art. 18");
    expect(e.secoes.find((s) => s.id === "VIII")?.texto).toContain("[PREENCHER");
  });
  it("não obrigatória faltante não bloqueia", () => {
    const e = gerarEtp(demo.dfd);
    expect(e.pendencias.find((x) => x.campo === "ETP.XII")?.bloqueante).toBe(false);
  });
  it("com todos os insumos não há pendência bloqueante", () => {
    const e = gerarEtp(demo.dfd, {
      requisitos: "r", levantamentoMercado: "m", solucao: "s", parcelamento: "p", resultados: "x",
      providencias: "v", contratacoesCorrelatas: "c", impactosAmbientais: "i", viabilidade: "Viável.", precos,
    });
    expect(e.pendencias.some((p) => p.bloqueante)).toBe(false);
    expect(e.secoes.every((s) => !s.pendente)).toBe(true);
  });
  it("IV deriva dos itens do DFD e VI usa a análise de preços", () => {
    const e = gerarEtp(demo.dfd, { precos });
    expect(e.secoes.find((s) => s.id === "IV")?.texto).toContain("Microcomputador");
    expect(e.secoes.find((s) => s.id === "VI")?.texto).toContain("R$ 3.800,00");
  });
  it("DFD vazio herda pendências bloqueantes", () => {
    const e = gerarEtp({ ...demo.dfd, descricaoNecessidade: "" });
    expect(e.secoes.find((s) => s.id === "I")?.pendente).toBe(true);
    expect(e.pendencias.some((p) => p.campo === "DFD.descricaoNecessidade" && p.bloqueante)).toBe(true);
  });
  it("traz aviso de revisão humana", () => {
    expect(gerarEtp(demo.dfd).aviso).toContain("Requer revisão humana");
  });
});

describe("gerarTr e markdown", () => {
  const precos = analisarPrecos(demo.cotacoes, { hoje: demo.hoje });
  const etp = gerarEtp(demo.dfd, { precos, solucao: "Solução X", requisitos: "Req Y" });
  it("tem alíneas a) a j)", () => {
    const tr = gerarTr(etp);
    expect(tr.secoes.map((s) => s.id)).toEqual(["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"]);
    expect(tr.secoes.find((s) => s.id === "c")?.texto).toBe("Solução X");
    expect(tr.secoes.find((s) => s.id === "d")?.texto).toBe("Req Y");
  });
  it("alíneas sem dado ficam [PREENCHER] e bloqueantes", () => {
    const tr = gerarTr(etp);
    expect(tr.secoes.find((s) => s.id === "j")?.texto).toContain("[PREENCHER");
    expect(tr.pendencias.find((p) => p.campo === "TR.j")?.bloqueante).toBe(true);
  });
  it("herda pendências bloqueantes do ETP", () => {
    expect(gerarTr(etp).pendencias.some((p) => p.campo.startsWith("ETP→"))).toBe(true);
  });
  it("insumos completos zeram pendências próprias do TR", () => {
    const tr = gerarTr(etp, {
      modeloExecucao: "e", modeloGestao: "f", medicaoPagamento: "g", selecaoFornecedor: "h",
      adequacaoOrcamentaria: "j", prazoVigencia: "12 meses", prorrogacao: "não",
    });
    expect(tr.pendencias.filter((p) => p.campo.startsWith("TR.")).length).toBe(0);
  });
  it("markdown inclui título, aviso, seções e pendências", () => {
    const md = documentoParaMarkdown(gerarTr(etp));
    expect(md).toContain("# Minuta de Termo de Referência");
    expect(md).toContain("Requer revisão humana");
    expect(md).toContain("## a.");
    expect(md).toContain("**[BLOQUEANTE]**");
  });
});

describe("minutas sem travessão e sem identificador interno", () => {
  it("título diz minuta e o inciso II não expõe o UUID do item do PCA", () => {
    const uuid = "64b12b1b-7927-4eb5-ac54-7a1b2c3d4e5f";
    const etp = gerarEtp({ ...demo.dfd, id: uuid, itemPcaId: uuid });
    expect(etp.titulo).toBe("Minuta de Estudo Técnico Preliminar");
    const md = documentoParaMarkdown(etp);
    expect(md).not.toContain(uuid);
    expect(md).not.toMatch(/[—–]/);
    expect(md).toContain("## I. Descrição da necessidade");
  });
});
