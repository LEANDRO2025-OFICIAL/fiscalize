import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { documentoParaMarkdown } from "../planejamento/documentos";
import { documentoParaDocx } from "../planejamento/docx";
import { competenciaValida, dataReferenciaCompetencia, gerarRelatorioGerencial, type DadosRelatorioGerencial } from "./relatorio-gerencial";

const base: DadosRelatorioGerencial = {
  orgao: "Órgão de Exemplo",
  competencia: "2027-03",
  dataReferencia: "2027-03-31",
  ciclo: {
    planejamento: { exercicio: 2027, itens: 12, riscoAlto: 2 },
    preparatoria: { total: 5, emElaboracao: 3, concluidos: 2, pendentesEtpTr: 3 },
    licitacoes: { emAndamento: 1, homologadas: 4 },
    contratos: { vigentes: 7, vencemEm30Dias: 1 },
    controle: { abertas: 2, vencidas: 1 },
  },
  financeiro: { contratado: 1_234_567.8, medidoNoMes: 100_000, acumulado: 308_641.95, glosas: 2500.5 },
  fornecedores: {
    hhi: 2812.345,
    faixa: "alta",
    maiores: [
      { nome: "Fornecedor A", contratos: 3, valor: 800_000, participacaoPercentual: 64.8 },
      { nome: "Fornecedor B", contratos: 1, valor: 434_567.8, participacaoPercentual: 35.2 },
    ],
  },
  alertas: [
    { nivel: "atencao", titulo: "Medição 3 aguardando decisão" },
    { nivel: "critico", titulo: "Prazo vencido — contrato EX-01" },
  ],
  prazosProximos30: [{ data: "2027-04-10", titulo: "Fim da vigência" }, { data: "2027-04-02", titulo: "Obrigação X" }],
};

const md = (p: Partial<DadosRelatorioGerencial> = {}) => documentoParaMarkdown(gerarRelatorioGerencial({ ...base, ...p }));
const xmlDocx = (p: Partial<DadosRelatorioGerencial> = {}) =>
  strFromU8(unzipSync(new Uint8Array(documentoParaDocx(gerarRelatorioGerencial({ ...base, ...p }))))["word/document.xml"]!);

describe("gerarRelatorioGerencial", () => {
  it("monta título, seções e números em pt-BR", () => {
    const texto = md();
    expect(texto).toContain("# Minuta de Relatório Gerencial Mensal");
    expect(texto).toContain("R$ 1.234.567,80");
    expect(texto).toContain("Percentual acumulado sobre o valor contratado: 25,00%");
    expect(texto).toContain("HHI) é de 2.812,35, faixa alta");
    expect(texto).toContain("1º Fornecedor A: 3 contratos, R$ 800.000,00, 64,80% do valor total.");
    expect(texto).toContain("março de 2027");
  });

  it("deixa a análise para preencher ao fim das seções analíticas e a assinatura em branco", () => {
    const doc = gerarRelatorioGerencial(base);
    expect(doc.secoes.map((s) => s.titulo)).toEqual([
      "Identificação", "Ciclo da contratação", "Execução financeira", "Concentração de fornecedores", "Alertas", "Prazos dos próximos 30 dias", "Assinatura do gestor",
    ]);
    expect(doc.secoes.filter((s) => s.texto.endsWith("Análise e providências: [PREENCHER]"))).toHaveLength(5);
    expect(doc.secoes.at(-1)!.texto).toContain("Assinatura: ______");
  });

  it("lista críticos antes, limita a 15 alertas e ordena prazos", () => {
    const muitos = Array.from({ length: 20 }, (_, i) => ({ nivel: i % 2 ? "critico" as const : "atencao" as const, titulo: `Alerta ${i}` }));
    const texto = md({ alertas: muitos });
    expect(texto.match(/^(Crítico|Atenção): /gm)).toHaveLength(15);
    expect(texto).toContain("Há mais 5 alertas além dos 15 listados.");
    expect(texto.indexOf("Crítico: Alerta 1")).toBeLessThan(texto.indexOf("Atenção: Alerta 0"));
    expect(md().indexOf("02/04/2027")).toBeLessThan(md().indexOf("10/04/2027"));
  });

  it("não usa travessão nem listas com marcadores e trata casos vazios", () => {
    const texto = md({ alertas: [], prazosProximos30: [], fornecedores: { hhi: 0, faixa: "baixa", maiores: [] }, ciclo: null,
      financeiro: { contratado: 0, medidoNoMes: 0, acumulado: 0, glosas: 0 } });
    expect(texto).not.toMatch(/[—–]/);
    expect(md()).not.toMatch(/[—–]/);
    expect(texto).not.toMatch(/^\s*[-*] /m);
    expect(texto).toContain("Nenhum alerta crítico ou de atenção");
    expect(texto).toContain("Percentual acumulado indisponível");
  });

  it("rejeita competência e data inválidas", () => {
    expect(competenciaValida("2027-13")).toBe(false);
    expect(() => gerarRelatorioGerencial({ ...base, competencia: "2027-13" })).toThrow();
    expect(() => gerarRelatorioGerencial({ ...base, dataReferencia: "2027-02-31" })).toThrow();
  });
});

describe("documentoParaDocx do relatório gerencial", () => {
  it("usa título, aviso e assinatura próprios, com abertura em negrito e sem travessão", () => {
    const xml = xmlDocx();
    expect(xml).toContain("MINUTA DE RELATÓRIO GERENCIAL MENSAL");
    expect(xml).toContain("Requer revisão humana");
    expect(xml).toContain("Análise e providências: [PREENCHER]");
    expect(xml).toContain("Assinatura: ______");
    expect(xml).toMatch(/<w:b\/><\/w:rPr><w:t xml:space="preserve">Em março de 2027/);
    expect(xml).not.toContain("**");
    expect(xml).not.toMatch(/[—–]/);
    expect(xml.match(/Local e data/g)).toHaveLength(1);
  });
});

describe("dataReferenciaCompetencia", () => {
  it("usa o último dia da competência quando ela é anterior ao mês atual", () => {
    expect(dataReferenciaCompetencia("2026-10", "2026-12-10")).toBe("2026-10-31");
    expect(dataReferenciaCompetencia("2026-11", "2026-12-10")).toBe("2026-11-30");
    expect(dataReferenciaCompetencia("2028-02", "2028-05-02")).toBe("2028-02-29");
    expect(dataReferenciaCompetencia("2026-02", "2026-03-01")).toBe("2026-02-28");
    expect(dataReferenciaCompetencia("2025-12", "2026-01-15")).toBe("2025-12-31");
  });
  it("usa hoje na competência atual ou futura", () => {
    expect(dataReferenciaCompetencia("2026-12", "2026-12-10")).toBe("2026-12-10");
    expect(dataReferenciaCompetencia("2027-01", "2026-12-10")).toBe("2026-12-10");
  });
  it("rejeita competência inválida", () => {
    expect(() => dataReferenciaCompetencia("2026-13", "2026-12-10")).toThrow();
  });
});
