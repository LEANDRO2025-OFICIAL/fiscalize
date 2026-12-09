import { describe, it, expect } from "vitest";
import { conciliar, diasUteisEntre, exportarCsv, normalizarNumero, parseCsvErp, parseDataFlex, parseValorBr, prazoLimitePncp, similaridadeObjeto, somarDiasUteis } from "./index";
import type { RegistroErp, RegistroPncp } from "./index";
import { demo } from "./demo";

const erp = (o: Partial<RegistroErp> = {}): RegistroErp => ({ numeroContrato: "1/2025", ano: 2025, cnpjFornecedor: "11111111000111", objeto: "Compra de material de escritório", valor: 1000, dataAssinatura: "2025-02-03", modalidade: "licitacao", ...o });
const pn = (o: Partial<RegistroPncp> = {}): RegistroPncp => ({ numeroControlePNCP: "x-1", numeroContratoEmpenho: "001/2025", anoContrato: 2025, niFornecedor: "11.111.111/0001-11", objetoContrato: "Compra de material de escritório", valorGlobal: 1000, dataAssinatura: "2025-02-03", dataPublicacaoPncp: "2025-02-10", ...o });
const hoje = "2025-06-01";

describe("parsers", () => {
  it("valor brasileiro e ponto", () => {
    expect(parseValorBr("1.234,56")).toBe(1234.56);
    expect(parseValorBr("R$ 1.234.567,89")).toBe(1234567.89);
    expect(parseValorBr("1234.56")).toBe(1234.56);
    expect(parseValorBr("12,5")).toBe(12.5);
    expect(parseValorBr("1.234")).toBe(1234);
    expect(parseValorBr("abc")).toBeNull();
  });
  it("datas", () => {
    expect(parseDataFlex("05/03/2025")).toBe("2025-03-05");
    expect(parseDataFlex("2025-03-05T10:00:00Z")).toBe("2025-03-05");
    expect(parseDataFlex("31/02/2025")).toBeNull();
    expect(parseDataFlex("lixo")).toBeNull();
  });
  it("csv com ; e cabeçalhos acentuados", () => {
    const r = parseCsvErp(demo.csvErp);
    expect(r.erros).toEqual([]);
    expect(r.registros).toHaveLength(10);
    expect(r.registros[0]?.valor).toBe(125000.5);
    expect(r.registros[0]?.modalidade).toBe("licitacao");
    expect(r.registros[5]?.modalidade).toBe("contratacao_direta");
  });
  it("csv com vírgula e sem acento", () => {
    const t = "numero contrato,cnpj,objeto,valor,data assinatura\n7/2025,11111111000111,Obra,\"1.000,50\",2025-01-10";
    const r = parseCsvErp(t);
    expect(r.registros[0]).toMatchObject({ numeroContrato: "7/2025", ano: 2025, valor: 1000.5, modalidade: "outro" });
  });
  it("mapeamento customizado", () => {
    const t = "Cod;Doc;Desc;Preço;Quando\n3;11111111000111;X;10;01/02/2024";
    const r = parseCsvErp(t, { numeroContrato: "Cod", cnpjFornecedor: "Doc", objeto: "Desc", valor: "Preço", dataAssinatura: "Quando" });
    expect(r.registros).toHaveLength(1);
    expect(r.registros[0]?.ano).toBe(2024);
  });
  it("erros por linha com número da linha", () => {
    const t = "numero;cnpj;objeto;valor;data assinatura\n1/2025;123;X;10;01/02/2025\n2/2025;11111111000111;X;abc;01/02/2025\n3/2025;11111111000111;X;5;01/02/2025";
    const r = parseCsvErp(t);
    expect(r.registros).toHaveLength(1);
    expect(r.erros.map((e) => e.linha)).toEqual([2, 3]);
    expect(r.erros[0]?.motivo).toContain("CNPJ");
  });
  it("cabeçalho sem colunas obrigatórias e arquivo vazio", () => {
    expect(parseCsvErp("a;b\n1;2").erros[0]?.motivo).toContain("obrigatórias");
    expect(parseCsvErp("").erros).toHaveLength(1);
  });
  it("campo entre aspas com quebra de linha mantém numeração", () => {
    const t = "numero;cnpj;objeto;valor;data assinatura\n1/2025;11111111000111;\"a\nb\";10;01/02/2025\n2/2025;x;O;10;01/02/2025";
    const r = parseCsvErp(t);
    expect(r.registros).toHaveLength(1);
    expect(r.erros[0]?.linha).toBe(4);
  });
  it("rejeita aspas malformadas e linhas com quantidade incorreta de colunas", () => {
    const cabecalho = "numero;cnpj;objeto;valor;data assinatura";
    const semFechamento = parseCsvErp(`${cabecalho}\n1/2025;00000000000000;X;10;"2025-02-01`);
    expect(semFechamento.registros).toEqual([]);
    expect(semFechamento.erros).toEqual([{ linha: 2, motivo: "Campo entre aspas sem fechamento." }]);
    const aspasInvalidas = parseCsvErp(`${cabecalho}\n1/2025;00000000000000;"X"extra;10;2025-02-01`);
    expect(aspasInvalidas.registros).toEqual([]);
    expect(aspasInvalidas.erros).toEqual([{ linha: 2, motivo: "Aspas em posição inválida." }]);
    const colunaExtra = parseCsvErp(`${cabecalho}\n1/2025;00000000000000;X;10;2025-02-01;extra`);
    expect(colunaExtra.registros).toEqual([]);
    expect(colunaExtra.erros).toEqual([{ linha: 2, motivo: "Quantidade de colunas diferente do cabeçalho." }]);
  });
});

describe("dias úteis e prazo", () => {
  it("soma pulando fins de semana", () => {
    expect(somarDiasUteis("2025-02-07", 1)).toBe("2025-02-10");
    expect(somarDiasUteis("2025-02-03", 10)).toBe("2025-02-17");
  });
  it("pula feriados", () => {
    expect(somarDiasUteis("2025-02-07", 1, ["2025-02-10"])).toBe("2025-02-11");
  });
  it("prazos 20 e 10 dias úteis", () => {
    expect(prazoLimitePncp("2025-02-03", "licitacao")).toBe("2025-03-03");
    expect(prazoLimitePncp("2025-02-03", "contratacao_direta")).toBe("2025-02-17");
  });
  it("dias úteis entre", () => {
    expect(diasUteisEntre("2025-02-07", "2025-02-12")).toBe(3);
    expect(diasUteisEntre("2025-02-07", "2025-02-07")).toBe(0);
  });
});

describe("normalização e similaridade", () => {
  it("número", () => {
    expect(normalizarNumero("001/2025", 2025)).toBe("1/2025");
    expect(normalizarNumero("CT-12/2025", 2025)).toBe("12/2025");
    expect(normalizarNumero("000012", 2025)).toBe("12/2025");
  });
  it("jaccard", () => {
    expect(similaridadeObjeto("Compra de material", "compra material")).toBe(1);
    expect(similaridadeObjeto("alfa beta gama", "delta epsilon zeta")).toBe(0);
    expect(similaridadeObjeto("", "")).toBe(1);
  });
});

describe("conciliar", () => {
  it("casado perfeito é conforme", () => {
    const r = conciliar([erp()], [pn()], { hoje });
    expect(r.casados[0]?.tipoCasamento).toBe("exato");
    expect(r.casados[0]?.divergencias).toEqual([]);
    expect(r.resumo.percentualConformidade).toBe(100);
  });
  it("valor dentro da tolerância não diverge; fora diverge", () => {
    expect(conciliar([erp()], [pn({ valorGlobal: 1004 })], { hoje }).casados[0]?.divergencias).toEqual([]);
    const d = conciliar([erp()], [pn({ valorGlobal: 1100 })], { hoje }).casados[0]?.divergencias[0];
    expect(d).toMatchObject({ campo: "valor", severidade: "alta" });
    expect(conciliar([erp()], [pn({ valorGlobal: 1030 })], { hoje, toleranciaValorPercentual: 5 }).casados[0]?.divergencias).toEqual([]);
  });
  it("CNPJ divergente casa por número+valor+data", () => {
    const r = conciliar([erp()], [pn({ niFornecedor: "99999999000199" })], { hoje });
    expect(r.casados[0]?.tipoCasamento).toBe("casado_por_aproximacao");
    expect(r.casados[0]?.divergencias.map((d) => d.campo)).toContain("cnpj");
  });
  it("número diferente casa por CNPJ+valor+data", () => {
    const r = conciliar([erp()], [pn({ numeroContratoEmpenho: "99/2025" })], { hoje });
    expect(r.casados[0]?.tipoCasamento).toBe("casado_por_aproximacao");
    expect(r.casados[0]?.divergencias.map((d) => d.campo)).toEqual(["numero"]);
    expect(r.resumo.casadosPorAproximacao).toBe(1);
  });
  it("objeto divergente respeita limiar", () => {
    const p = pn({ objetoContrato: "Serviço de manutenção predial" });
    expect(conciliar([erp()], [p], { hoje }).casados[0]?.divergencias[0]?.campo).toBe("objeto");
    expect(conciliar([erp()], [p], { hoje, limiarSimilaridadeObjeto: 0 }).casados[0]?.divergencias).toEqual([]);
  });
  it("data de assinatura divergente", () => {
    const r = conciliar([erp()], [pn({ dataAssinatura: "2025-02-04" })], { hoje });
    expect(r.casados[0]?.divergencias.map((d) => d.campo)).toEqual(["dataAssinatura"]);
  });
  it("publicado fora do prazo", () => {
    const r = conciliar([erp()], [pn({ dataPublicacaoPncp: "2025-03-06" })], { hoje });
    expect(r.publicadosForaDoPrazo).toHaveLength(1);
    expect(r.publicadosForaDoPrazo[0]?.diasUteisAtraso).toBe(3);
    expect(r.resumo.conformes).toBe(0);
  });
  it("feriados reduzem o atraso", () => {
    const r = conciliar([erp()], [pn({ dataPublicacaoPncp: "2025-03-06" })], { hoje, feriados: ["2025-02-10"] });
    expect(r.publicadosForaDoPrazo[0]?.prazoLimite).toBe("2025-03-04");
    expect(r.publicadosForaDoPrazo[0]?.diasUteisAtraso).toBe(2);
  });
  it("só no ERP: no prazo e atrasado", () => {
    const r = conciliar([erp({ dataAssinatura: "2025-05-26", modalidade: "contratacao_direta" }), erp({ numeroContrato: "2/2025" })], [], { hoje });
    expect(r.soNoErp[0]?.situacao).toBe("no_prazo");
    expect(r.soNoErp[1]?.situacao).toBe("publicacao_atrasada");
    expect(r.soNoErp[1]?.diasUteisAtraso).toBeGreaterThan(0);
    expect(r.resumo.soNoErpAtrasados).toBe(1);
  });
  it("só no PNCP", () => {
    const r = conciliar([], [pn()], { hoje });
    expect(r.soNoPncp).toHaveLength(1);
    expect(r.resumo.percentualConformidade).toBe(0);
  });
  it("vazio dá 100%", () => {
    expect(conciliar([], [], { hoje }).resumo.percentualConformidade).toBe(100);
  });
  it("traz fundamento e nota de revisão humana", () => {
    const r = conciliar([erp()], [pn()], { hoje });
    expect(r.fundamento).toContain("art. 94");
    expect(r.nota).toContain("Requer revisão humana");
  });
  it("não reutiliza o mesmo registro PNCP em dois casamentos", () => {
    const r = conciliar([erp(), erp({ numeroContrato: "1/2025" })], [pn()], { hoje });
    expect(r.casados).toHaveLength(1);
    expect(r.soNoErp).toHaveLength(1);
  });
});

describe("demo e exportação", () => {
  const r = demo.resultado;
  it("cenários da demo", () => {
    expect(r.casados).toHaveLength(8);
    expect(r.soNoPncp).toHaveLength(1);
    expect(r.soNoErp.map((s) => s.situacao).sort()).toEqual(["no_prazo", "publicacao_atrasada"]);
    expect(r.casados.filter((c) => c.tipoCasamento === "casado_por_aproximacao")).toHaveLength(2);
    expect(r.publicadosForaDoPrazo.map((f) => f.erp.numeroContrato)).toEqual(["005/2025"]);
    const campos = r.casados.flatMap((c) => c.divergencias.map((d) => d.campo));
    expect(campos).toEqual(expect.arrayContaining(["valor", "cnpj", "numero", "objeto"]));
  });
  it("csv exportado", () => {
    const csv = exportarCsv(r);
    expect(csv.split("\n")[0]).toContain("tipo;numeroContrato");
    expect(csv).toContain("so_no_pncp");
    expect(csv).toContain("sinal para revisão".charAt(0).toUpperCase() + "inal para revisão");
    expect(csv).not.toMatch(/fraude|irregular/i);
    expect(csv).toContain("Requer revisão humana");
  });
  it("neutraliza injeção de fórmula", () => {
    const csv = exportarCsv(conciliar([erp({ objeto: "=SOMA(1)" })], [pn({ objetoContrato: "Outro assunto totalmente" })], { hoje }));
    expect(csv).toContain("'=SOMA(1)");
  });
});
