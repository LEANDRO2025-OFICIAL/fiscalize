import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { documentoParaMarkdown } from "../planejamento/documentos";
import { documentoParaDocx } from "../planejamento/docx";
import { gerarRelatorioFiscalizacao, type DadosRelatorioFiscalizacao } from "./relatorio";

const base: DadosRelatorioFiscalizacao = {
  competencia: "2027-03",
  dataReferencia: "2027-03-31",
  contrato: { numero: "EX-01/2027", objeto: "Manutenção de equipamentos", fornecedorNome: "Fornecedor Fictício", valorGlobal: 1000 },
  fiscal: { nome: "Fiscal de Exemplo", portaria: "EX-02/2027" },
  medicoes: [],
  itens: [
    { descricao: "Motor", quantidade: 1, valorUnitario: 900 },
    { descricao: "Filtro", quantidade: 1, valorUnitario: 100 },
  ],
  recebimentos: [],
  ocorrencias: [],
  evidencias: [],
  obrigacoes: [],
};

const medicao: DadosRelatorioFiscalizacao["medicoes"][number] = {
  numero: 2,
  competencia: "2027-03-01",
  situacao: "aprovada",
  valorBruto: 300,
  valorGlosa: 50,
  valorLiquido: 250,
  linhas: [{ descricao: "Motor", subtotal: 225 }, { descricao: "Filtro", subtotal: 75 }],
  glosas: [{ valor: 50, motivo: "Material danificado" }],
};

const markdown = (parcial: Partial<DadosRelatorioFiscalizacao> = {}) =>
  documentoParaMarkdown(gerarRelatorioFiscalizacao({ ...base, ...parcial }));

describe("gerarRelatorioFiscalizacao", () => {
  it("inclui o checklist como seção opcional no Markdown e no Word quando fornecido", () => {
    expect(markdown()).not.toContain("Encerramento do contrato");
    const documento = gerarRelatorioFiscalizacao({
      ...base,
      checklist: [{ chave: "garantia", rotulo: "Garantia contratual", situacao: "pendente", detalhe: "Garantias a liberar ou executar: 1." }],
    });
    expect(documento.secoes.find((secao) => secao.titulo === "Encerramento do contrato")).toMatchObject({
      obrigatoria: false,
      texto: "- Garantia contratual (Pendente). Garantias a liberar ou executar: 1.",
    });
    expect(documentoParaMarkdown(documento)).toContain("Garantia contratual (Pendente). Garantias a liberar ou executar: 1.");
    const zip = unzipSync(documentoParaDocx(documento));
    const xml = strFromU8(zip["word/document.xml"]!);
    expect(xml).toContain("Encerramento do contrato");
    expect(xml).toContain("Garantias a liberar ou executar: 1.");
  });

  it("inclui o resumo mensal do diário no Markdown e no Word quando há registros", () => {
    expect(markdown()).not.toContain("Diário de obra");
    const documento = gerarRelatorioFiscalizacao({
      ...base,
      resumoDiario: { diasRegistrados: 2, diasImpraticaveis: 1, efetivoMedio: 3.5 },
    });
    expect(documento.secoes.find((secao) => secao.titulo === "Diário de obra")).toMatchObject({ obrigatoria: false });
    expect(documentoParaMarkdown(documento)).toContain("1 dia impraticável.");
    const xml = strFromU8(unzipSync(documentoParaDocx(documento))["word/document.xml"]!);
    expect(xml).toContain("Efetivo médio diário de 3,5 pessoas.");
  });

  it("registra um período sem medições e mantém o acumulado anterior", () => {
    const md = markdown({ medicoes: [{ ...medicao, competencia: "2027-02-01" }] });
    expect(md).toContain("# Minuta de Relatório de Fiscalização");
    expect(md).toContain("Nenhuma medição registrada na competência.");
    expect(md).toContain("Percentual acumulado sobre o valor global: 25%.");
    expect(md).not.toContain("Material danificado");
    expect(md).not.toContain("Itens da classe A");
  });

  it("lista a glosa e calcula o percentual líquido aprovado até a competência", () => {
    const md = markdown({ medicoes: [
      { ...medicao, numero: 1, competencia: "2027-02-01" },
      medicao,
      { ...medicao, numero: 3, situacao: "rejeitada" },
      { ...medicao, numero: 4, competencia: "2027-04-01" },
    ] });
    expect(md).toContain("Medição nº 2 (aprovada). Bruto: R$ 300,00. Glosa: R$ 50,00. Líquido: R$ 250,00.");
    expect(md).toContain("Medição nº 2: R$ 50,00. Motivo: Material danificado.");
    expect(md).toContain("Medição nº 3 (rejeitada)");
    expect(md).not.toContain("Medição nº 4");
    expect(md).toContain("Percentual acumulado sobre o valor global: 50%.");
    expect(md).toContain("Itens da classe A: 75% do valor bruto medido no período");
  });

  it("lida com uma medição antiga sem memória de cálculo disponível", () => {
    const md = markdown({ medicoes: [medicao, { ...medicao, numero: 3, linhas: [], glosas: [] }] });
    expect(md).toContain("Medição nº 3: R$ 50,00. Motivo não registrado.");
    expect(md).not.toContain("Itens da classe A");
  });

  it("seleciona registros do mês e considera prazos absolutos e relativos na janela de 30 dias", () => {
    const md = markdown({
      recebimentos: [{ data: "2027-03-31", situacao: "conforme", parecer: "Entrega conferida" }],
      ocorrencias: [
        { criadoEm: "2027-03-01T00:00:00Z", tipo: "entrega", gravidade: "baixa", descricao: "Atraso registrado", status: "aberta" },
        { criadoEm: "2027-04-01T00:00:00Z", tipo: "entrega", gravidade: "baixa", descricao: "Fora do período", status: "aberta" },
      ],
      evidencias: [{ criadoEm: "2027-03-31T23:59:59Z", nomeArquivo: "vistoria.pdf", tipo: "documento", sha256: "abcdef0123456789" }],
      obrigacoes: [
        { id: "1", descricao: "Entregar a garantia", tipo: "entrega", criadoEm: "2027-02-01", dataLimite: "2027-03-01", prazoDias: 90 },
        { id: "2", descricao: "Entregar o balanço", tipo: "relatorio", criadoEm: "2027-03-30", dataLimite: null, prazoDias: 31 },
        { id: "3", descricao: "Fora da janela", tipo: "relatorio", criadoEm: "2027-03-31", dataLimite: null, prazoDias: 31 },
      ],
    });

    expect(md).toContain("Parecer: Entrega conferida.");
    expect(md).toContain("Atraso registrado");
    expect(md).not.toContain("Fora do período");
    expect(md).toContain("vistoria.pdf (documento). SHA-256 (12 primeiros caracteres): abcdef012345.");
    expect(md).not.toContain("abcdef0123456789");
    expect(md).toContain("Vencida em 01/03/2027. Entregar a garantia");
    expect(md).toContain("A vencer em 30/04/2027. Entregar o balanço");
    expect(md).not.toContain("Fora da janela");
  });

  it("remove travessões e deixa assinatura e data em branco nos dois formatos", () => {
    const documento = gerarRelatorioFiscalizacao({
      ...base,
      contrato: { ...base.contrato, objeto: "Manutenção \u2014 etapa 1 \u2013 vistoria" },
    });
    const md = documentoParaMarkdown(documento);
    expect(md).not.toMatch(/[\u2013\u2014]/);
    expect(md).toContain("Fiscal: Fiscal de Exemplo");
    expect(md).toContain("Portaria: EX-02/2027");
    expect(md.match(/\[PREENCHER:/g)).toHaveLength(2);
    expect(md.split("## 10. Assinatura do fiscal")[1]).toMatch(
      /^ \(obrigatória\)\n\n- Assinatura: _+\n- Local e data: _+\n$/,
    );

    const xml = strFromU8(unzipSync(documentoParaDocx(documento))["word/document.xml"]!);
    expect(xml).toContain("MINUTA DE RELATÓRIO DE FISCALIZAÇÃO");
    expect(xml).toContain("Confira os registros e complete a minuta antes de assinar.");
    expect(xml).not.toMatch(/[\u2013\u2014]/);
    const assinatura = xml.split("10. Assinatura do fiscal.")[1];
    expect(assinatura).toMatch(/Assinatura: _+<\/w:t>/);
    expect(assinatura).toMatch(/Local e data: _+<\/w:t>/);
    expect(assinatura).not.toContain("Fiscal de Exemplo");
  });
});
