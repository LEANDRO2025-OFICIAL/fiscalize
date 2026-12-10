import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { documentoParaDocx } from "./docx";
import { documentoParaMarkdown, gerarTr } from "./documentos";
import { gerarMinutaEdital } from "./edital";
import { AVISO_REVISAO, type Documento } from "./tipos";

const licitacao = {
  numero: "PE 001/2030",
  modalidade: "pregao",
  criterio: "menor_preco",
  objeto: "Fornecimento de material de escritório",
  dataAbertura: "2030-02-01",
  dataEncerramento: "2030-02-15",
  valorEstimado: "12345.67",
} as const;

const etp: Documento = { titulo: "Minuta de Estudo Técnico Preliminar", secoes: [], pendencias: [], aviso: AVISO_REVISAO };
const tr = gerarTr(etp, {
  objeto: "100 caixas de papel para impressão",
  prazoVigencia: "12 meses",
  prorrogacao: "Conforme previsão no TR",
  medicaoPagamento: "Pagamento após o recebimento definitivo.",
});
const trSemPendencias = { ...tr, pendencias: [] };

describe("gerarMinutaEdital", () => {
  it("gera o título, as 11 seções e o aviso de revisão", () => {
    const minuta = gerarMinutaEdital(trSemPendencias, licitacao);
    expect(minuta.titulo).toBe("Minuta de Edital");
    expect(minuta.aviso).toBe(AVISO_REVISAO);
    expect(minuta.secoes.map((s) => s.titulo)).toEqual([
      "Preâmbulo", "Objeto e especificações", "Condições de participação", "Apresentação da proposta",
      "Julgamento", "Habilitação", "Recursos", "Sanções", "Pagamento", "Disposições finais", "Relação de anexos",
    ]);
    const markdown = documentoParaMarkdown(minuta);
    expect(markdown).toContain("Termo de Referência (Anexo I)");
    expect(markdown).toContain("100 caixas de papel para impressão");
    expect(markdown).toContain("Prazo de vigência: 12 meses.");
    expect(markdown).toContain("Pagamento após o recebimento definitivo.");
    expect(markdown).toContain("Anexo II: Estudo Técnico Preliminar (ETP)");
    expect(markdown).toContain("Anexo III: Modelo de proposta");
    expect(markdown).toContain("Anexo IV: Minuta de contrato");
  });

  it("preenche o preâmbulo com os dados da licitação", () => {
    const preambulo = gerarMinutaEdital(trSemPendencias, licitacao).secoes[0]!;
    expect(preambulo.pendente).toBe(false);
    expect(preambulo.texto).toBe([
      "- Número: PE 001/2030",
      "- Modalidade: Pregão",
      "- Critério de julgamento: Menor preço",
      "- Objeto: Fornecimento de material de escritório",
      "- Data de abertura: 01/02/2030",
      "- Data de encerramento: 15/02/2030",
      "- Valor estimado: R$ 12.345,67",
    ].join("\n"));
  });

  it("sinaliza as cláusulas a preencher e os bloqueios do TR e da licitação", () => {
    const minuta = gerarMinutaEdital(tr, null);
    expect(minuta.secoes[0]).toMatchObject({ texto: "[PREENCHER: dados da licitação vinculada]", pendente: true });
    for (const indice of [2, 3, 4, 5, 6, 7, 9]) {
      const secao = minuta.secoes[indice]!;
      expect(secao.pendente).toBe(true);
      expect(secao.texto).toMatch(/^\[PREENCHER: .+\[referência legal a conferir\]\]$/);
    }
    expect(minuta.pendencias).toEqual(expect.arrayContaining([
      expect.objectContaining({ campo: "Edital.1", bloqueante: true }),
      expect.objectContaining({ campo: "TR.b", mensagem: expect.stringContaining("Pendência bloqueante do TR"), bloqueante: true }),
    ]));
    expect(gerarMinutaEdital(trSemPendencias, licitacao).pendencias.some((p) => p.bloqueante)).toBe(false);
  });

  it("remove travessões dos dados importados e não introduz citações com art.", () => {
    const trComTexto = {
      ...tr,
      secoes: tr.secoes.map((s) => s.id === "g" ? { ...s, texto: "Pagamento \u2014 após o recebimento." } : s),
    };
    const minuta = gerarMinutaEdital(trComTexto, { ...licitacao, objeto: "Papel \u2013 uso interno" });
    const markdown = documentoParaMarkdown(minuta);
    expect(markdown).not.toMatch(/[\u2013\u2014]/);
    expect(markdown).toContain("Pagamento, após o recebimento.");
    expect(markdown).toContain("Papel, uso interno");
    expect(markdown).toContain("art. 6º, XXIII");
    expect(markdown.replaceAll("art. 6º, XXIII", "")).not.toMatch(/\bart\. /i);
  });

  it("exporta Word com o título do edital e preserva o preâmbulo quando o valor estiver pendente", () => {
    const minuta = gerarMinutaEdital(trSemPendencias, { ...licitacao, valorEstimado: null });
    expect(minuta.secoes[0]?.pendente).toBe(true);
    const xml = strFromU8(unzipSync(documentoParaDocx(minuta))["word/document.xml"]!);
    expect(xml).toContain(">MINUTA DE EDITAL</w:t>");
    expect(xml).toContain("Número: PE 001/2030");
    expect(xml).toContain('[A PREENCHER: valor estimado da licitação]');
  });
});
