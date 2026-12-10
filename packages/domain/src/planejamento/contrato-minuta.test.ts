import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { gerarMinutaContrato, type DadosMinutaContrato } from "./contrato-minuta";
import { documentoParaMarkdown } from "./documentos";
import { documentoParaDocx } from "./docx";

const dados: DadosMinutaContrato = {
  orgaoNome: "Órgão Exemplo",
  numero: "CT-001/2030",
  fornecedorNome: "Fornecedor Exemplo",
  fornecedorCnpj: "99.999.999/0001-99",
  objeto: "Fornecimento de papel \u2014 uso interno.",
  dataAssinatura: "2030-04-01",
  dataFim: "2031-04-01",
  valorGlobal: "50.02",
  itens: [
    { descricao: "Papel", unidadeMedida: "pacote", quantidadeTotal: "2.0000", valorUnitario: "25.00" },
    { descricao: "Envelope", unidadeMedida: "centena", quantidadeTotal: "0.5000", valorUnitario: "0.03" },
  ],
  obrigacoes: [{ descricao: "Entregar o material.", prazoDias: 10 }],
  fiscalizacao: { fiscalNome: "Fiscal Exemplo", portaria: "Portaria de exemplo" },
};
const soma = "A soma dos itens (R$ 50,02) diverge do valor global cadastrado (R$ 50,01).";
const pagamento = "Pagamento após recebimento, conforme art. indicado no TR.";

describe("gerarMinutaContrato", () => {
  it("preenche os dados cadastrados, apresenta os valores da tabela e deixa assinaturas em branco", () => {
    const doc = gerarMinutaContrato(dados);
    const md = documentoParaMarkdown(doc);
    expect(doc.titulo).toBe("Minuta de Contrato");
    expect(md).toContain("# Minuta de Contrato\n");
    expect(md).toContain("Contratante: Órgão Exemplo");
    expect(md).toContain("Contratada: Fornecedor Exemplo, CNPJ 99.999.999/0001-99");
    expect(md).toContain("[PREENCHER: representante da contratante]");
    expect(md).toContain("[PREENCHER: representante da contratada]");
    expect(md).toContain("Fornecimento de papel, uso interno.");
    expect(md).toContain("| Papel | pacote | 2 | R$ 25,00 | R$ 50,00 |");
    expect(md).toContain("| Envelope | centena | 0,5 | R$ 0,03 | R$ 0,02 |");
    expect(md).toContain("Soma dos itens: R$ 50,02.");
    expect(md).toContain("Valor global cadastrado: R$ 50,02.");
    expect(doc.pendencias.some((p) => p.bloqueante)).toBe(false);
    expect(md).toContain("Data de assinatura cadastrada: 01/04/2030. Término da vigência: 01/04/2031.");
    expect(md).toContain("Prazo: 10 dia(s).");
    expect(md).toContain("Fiscal designado: Fiscal Exemplo.");
    expect(md).toContain("Portaria: Portaria de exemplo.");
    expect(md).not.toMatch(/[\u2013\u2014]|\bart\.\s/i);
    expect(md).toMatch(/## Assinaturas\n\nContratante: _+\n\nContratada: _+\n\nTestemunha 1: _+\n\nTestemunha 2: _+\n$/);
  });

  it("sinaliza divergência de um centavo entre o valor global e a soma exibida", () => {
    const doc = gerarMinutaContrato({ ...dados, valorGlobal: "50.01" });
    expect(doc.pendencias).toContainEqual({ campo: "Contrato.3", mensagem: soma, bloqueante: true });
    expect(doc.secoes.find((s) => s.titulo === "Itens e valores")?.pendente).toBe(true);
  });

  it("compara centavos sem perda de precisão no limite do cadastro", () => {
    const doc = gerarMinutaContrato({
      ...dados,
      valorGlobal: "9999999999999999.99",
      itens: [{ ...dados.itens[0]!, quantidadeTotal: "1.0000", valorUnitario: "9999999999999999.98" }],
    });
    expect(doc.pendencias.find((p) => p.bloqueante)?.mensagem)
      .toContain("R$ 9.999.999.999.999.999,98");
    expect(documentoParaMarkdown(doc)).toContain("Valor global cadastrado: R$ 9.999.999.999.999.999,99.");
  });

  it("reaproveita só o texto da alínea g, mantém a remissão ao TR e pede revisão das cláusulas sem dados", () => {
    const g = { id: "g", titulo: "Medição e pagamento", texto: pagamento, obrigatoria: true, pendente: false };
    const doc = gerarMinutaContrato({
      ...dados,
      obrigacoes: [],
      tr: { secoes: [{ ...g, id: "a", texto: "Objeto diferente do TR." }, g] },
      fiscalizacao: { fiscalNome: null, portaria: null },
    });
    const md = documentoParaMarkdown(doc);
    expect(md).toContain("Termo de Referência (TR) anexo.");
    expect(md).toContain(pagamento);
    expect(md).not.toContain("Objeto diferente do TR.");
    expect(md.match(/\bart\.\s/gi)).toHaveLength(1);
    for (const titulo of ["Obrigações", "Fiscalização", "Dotação orçamentária", "Garantia", "Sanções", "Extinção", "Foro", "Disposições finais"]) {
      const secao = doc.secoes.find((s) => s.titulo === titulo)!;
      expect(secao).toMatchObject({ pendente: true, texto: expect.stringMatching(/^\[PREENCHER: .+ \[referência legal a conferir\]\]$/) });
      expect(doc.pendencias.some((p) => p.campo === `Contrato.${secao.id}`)).toBe(true);
    }
    const incompleto = gerarMinutaContrato({ ...dados, tr: { secoes: [{ ...g, pendente: true }] } });
    expect(incompleto.secoes.find((s) => s.titulo === g.titulo)).toMatchObject({ pendente: true, texto: expect.not.stringContaining(pagamento) });
  });

  it("exporta título, dados das cláusulas pendentes e quatro linhas em branco no Word", () => {
    const doc = gerarMinutaContrato({ ...dados, valorGlobal: "50.01" });
    const xml = strFromU8(unzipSync(documentoParaDocx(doc))["word/document.xml"]!);
    expect(xml).toContain(">MINUTA DE CONTRATO</w:t>");
    expect(xml).toContain("Contratante: Órgão Exemplo");
    expect(xml).toContain("[A PREENCHER: representante da contratada]");
    expect(xml).toContain("| Papel | pacote | 2 | R$ 25,00 | R$ 50,00 |");
    expect(xml).toContain(`[BLOQUEANTE] ${soma}`);
    expect(xml).toContain("Foro competente [referência legal a conferir]");
    expect(xml).toMatch(/Assinaturas<.*Contratante: _+<.*Contratada: _+<.*Testemunha 1: _+<.*Testemunha 2: _+<\/w:t><\/w:r><\/w:p>\s*<w:sectPr>/);
    expect(xml).not.toMatch(/[\u2013\u2014]|\bart\.\s/i);
  });
});
