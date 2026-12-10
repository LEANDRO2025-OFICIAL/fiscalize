import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { documentoParaMarkdown } from "../planejamento/documentos";
import { documentoParaDocx } from "../planejamento/docx";
import { montarPortariaDesignacao, RODAPE_PORTARIA, TITULO_MINUTA_PORTARIA, type DadosPortariaDesignacao } from "./portaria";

const base: DadosPortariaDesignacao = {
  contrato: { numero: "EX-01/2027", objeto: "Manutenção – equipamentos", dataAssinatura: "2027-01-10", dataFim: "2028-01-09" },
  contratada: { nome: "Fornecedor Fictício" },
};
const completo: DadosPortariaDesignacao = {
  ...base,
  gestor: { nome: "Gestor de Exemplo" },
  fiscalTecnico: { nome: "Fiscal Técnico de Exemplo" },
  fiscalAdministrativo: { nome: "Fiscal Administrativo de Exemplo" },
  suplentes: [{ nome: "Suplente Um" }, { nome: "Suplente Dois" }],
};

describe("montarPortariaDesignacao", () => {
  it("traz título, dados do contrato, vigência e campos a preencher", () => {
    const doc = montarPortariaDesignacao(completo);
    const md = documentoParaMarkdown(doc);
    expect(doc.titulo).toBe(TITULO_MINUTA_PORTARIA);
    expect(md).toContain("EX-01/2027");
    expect(md).toContain("Manutenção - equipamentos");
    expect(md).toContain("Fornecedor Fictício");
    expect(md).toContain("de 10/01/2027 a 09/01/2028");
    expect(md).toContain("Gestor de Exemplo");
    expect(md).toContain("Fiscal Técnico de Exemplo");
    expect(md).toContain("Fiscal Administrativo de Exemplo");
    expect(md).toContain("Suplente Um; Suplente Dois");
    expect(md).toContain("[PREENCHER: número e ano da portaria]");
    expect(md).toContain("[PREENCHER: local e data da assinatura]");
    expect(md).toContain("[PREENCHER: nome, cargo e assinatura da autoridade competente]");
    expect(md).toContain("Vigência da portaria");
    expect(md).toContain("[referência legal a conferir]");
    expect(md.trim().endsWith(RODAPE_PORTARIA)).toBe(true);
  });

  it("sem dados de designação gera lacunas a preencher", () => {
    const md = documentoParaMarkdown(montarPortariaDesignacao({ ...base, fiscalCadastrado: { nome: "Fiscal Cadastrado" } }));
    expect(md).toContain("[PREENCHER: nome, cargo e matrícula do gestor]");
    expect(md).toContain("confirmar a função do fiscal cadastrado no contrato, Fiscal Cadastrado");
    expect(md).toContain("[PREENCHER: nome e matrícula do fiscal administrativo]");
    expect(md).toContain("[PREENCHER: nomes e matrículas dos suplentes]");
  });

  it("não usa travessão, lista com marcador, UUID nem cita artigo de lei", () => {
    for (const dados of [completo, base]) {
      const md = documentoParaMarkdown(montarPortariaDesignacao(dados));
      expect(md).not.toMatch(/[–—]/);
      expect(md).not.toMatch(/^\s*[-*•] /m);
      expect(md).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
      expect(md).not.toMatch(/\bart(\.|igo)|\blei\s+n|§/i);
    }
  });

  it("gera docx com o título da portaria e o rodapé", () => {
    const xml = strFromU8(unzipSync(new Uint8Array(documentoParaDocx(montarPortariaDesignacao(completo))))["word/document.xml"]!);
    expect(xml).toContain("MINUTA DE PORTARIA DE DESIGNAÇÃO DE GESTOR E FISCAIS DO CONTRATO");
    expect(xml).toContain(RODAPE_PORTARIA);
    expect(xml).toContain("A PREENCHER: número e ano da portaria");
    expect(xml).not.toMatch(/[–—]/);
  });
});

describe("montarPortariaDesignacao com matrícula", () => {
  it("inclui a matrícula quando informada e mantém lacunas sem equipe", () => {
    const md = documentoParaMarkdown(montarPortariaDesignacao({
      ...base,
      gestor: { nome: "Gestor de Exemplo", matricula: "1234" },
      suplentes: [{ nome: "Suplente Um", matricula: "77" }, { nome: "Suplente Dois" }],
    }));
    expect(md).toContain("Gestor de Exemplo, matrícula 1234");
    expect(md).toContain("Suplente Um, matrícula 77; Suplente Dois");
    expect(md).toContain("[PREENCHER: nome e matrícula do fiscal técnico]");
  });
});
