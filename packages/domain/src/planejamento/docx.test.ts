import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { documentoParaDocx } from "./docx";
import { gerarEtp, gerarTr } from "./documentos";
import { AVISO_REVISAO, type Dfd } from "./tipos";

const dfd: Dfd = {
  id: "dfd-teste",
  unidadeRequisitante: "Unidade fictícia",
  responsavel: "Responsável fictício",
  descricaoNecessidade: "Aquisição de material — uso interno.",
  justificativa: "Reposição de estoque.",
  itens: [{ descricao: "Papel & envelopes <reciclados>", quantidade: 10, unidade: "pacotes" }],
  dataPrevista: "2030-01-01",
  prioridade: "media",
  vinculadoPca: false,
};

const etp = gerarEtp(dfd, {
  requisitos: "Material para uso diário – especificação mínima.\r\n- Papel\r\n- Envelopes\r\nAdequado para impressão de rascunho.",
});
const tr = gerarTr(etp);

describe("documentoParaDocx", () => {
  it.each([
    ["MINUTA DE ESTUDO TÉCNICO PRELIMINAR", etp],
    ["MINUTA DE TERMO DE REFERÊNCIA", tr],
  ] as const)("exporta %s com aviso e assinatura em branco", (titulo, documento) => {
    const arquivo = documentoParaDocx(documento);
    expect(Buffer.isBuffer(arquivo)).toBe(true);
    expect(documentoParaDocx(documento)).toEqual(arquivo);
    const partes = unzipSync(arquivo);
    const xml = strFromU8(partes["word/document.xml"]!);

    expect(xml).toContain(`<w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${titulo}</w:t>`);
    expect(xml).not.toMatch(/[—–]|w:numPr|>\s*- |\brascunho\b/i);
    expect(xml).toContain(`<w:i/></w:rPr><w:t xml:space="preserve">${AVISO_REVISAO}</w:t>`);
    expect(xml).toMatch(/Local e data: ____<\/w:t><\/w:r><\/w:p><w:p><w:r><w:t[^>]*>Responsável: ____<\/w:t><\/w:r><\/w:p><w:p><w:r><w:t[^>]*>Cargo\/matrícula: ____<\/w:t><\/w:r><\/w:p>\s*<w:sectPr>/);
  });

  it("destaca as pendências e mantém o texto das seções em prosa", () => {
    const xml = strFromU8(unzipSync(documentoParaDocx(etp))["word/document.xml"]!);

    expect(xml).toContain('<w:b/></w:rPr><w:t xml:space="preserve">I. Descrição da necessidade da contratação.</w:t>');
    expect(xml).toContain("Aquisição de material, uso interno.");
    expect(xml).toContain("Adequado para impressão de minuta.");
    expect(xml).toContain("Papel &amp; envelopes &lt;reciclados&gt;");
    expect(xml).toContain('<w:highlight w:val="yellow"/></w:rPr><w:t xml:space="preserve"> [A PREENCHER: Demonstração da previsão no plano de contratações anual]</w:t>');
    expect(xml).toContain('<w:p><w:r><w:t xml:space="preserve">Papel</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve">Envelopes</w:t></w:r></w:p>');
  });

  it("define papel A4, margens, fonte, entrelinha, recuo, cabeçalho e paginação", () => {
    const partes = unzipSync(documentoParaDocx(etp));
    const xml = strFromU8(partes["word/document.xml"]!);
    const estilos = strFromU8(partes["word/styles.xml"]!);
    const relacoes = strFromU8(partes["word/_rels/document.xml.rels"]!);

    expect(xml).toContain('<w:pgSz w:w="11906" w:h="16838"/>');
    expect(xml).toContain('<w:pgMar w:top="1701" w:right="1134" w:bottom="1134" w:left="1701"');
    expect(estilos).toContain('w:ascii="Arial"');
    expect(estilos).toContain('<w:sz w:val="24"/>');
    expect(estilos).toContain('w:line="360" w:lineRule="auto"');
    expect(estilos).toContain('<w:ind w:firstLine="709"/><w:jc w:val="both"/>');
    expect(xml).toContain('<w:headerReference w:type="default" r:id="rId2"/>');
    expect(xml).toContain('<w:footerReference w:type="default" r:id="rId3"/>');
    expect(relacoes).toMatch(/Id="rId2".+Target="header1.xml"/);
    expect(relacoes).toMatch(/Id="rId3".+Target="footer1.xml"/);
    expect(strFromU8(partes["word/header1.xml"]!)).toContain(">MINUTA</w:t>");
    expect(strFromU8(partes["word/footer1.xml"]!)).toContain('<w:fldSimple w:instr="PAGE">');
  });
});
