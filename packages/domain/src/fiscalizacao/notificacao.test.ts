import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { documentoParaMarkdown } from "../planejamento/documentos";
import { documentoParaDocx } from "../planejamento/docx";
import { gerarMinutaNotificacao, TITULO_MINUTA_NOTIFICACAO, type DadosNotificacao } from "./notificacao";

const base = {
  contrato: { numero: "EX-01/2027", objeto: "Manutenção — equipamentos" },
  fornecedor: { nome: "Fornecedor Fictício" },
  fiscal: { nome: "Fiscal de Exemplo" },
} satisfies Partial<DadosNotificacao>;

const ocorrencia = { tipo: "atraso", gravidade: "alta", descricao: "Entrega fora do prazo – item 3", criadoEm: "2027-03-10T12:00:00Z" };
const penalidade = { tipo: "multa", justificativa: "Descumprimento do cronograma — fase 2", baseLegal: "Cláusula 9 do contrato", criadoEm: "2027-03-12T12:00:00Z" };

const textoDocx = (doc: ReturnType<typeof gerarMinutaNotificacao>) =>
  strFromU8(unzipSync(new Uint8Array(documentoParaDocx(doc)))["word/document.xml"]!);

describe("gerarMinutaNotificacao", () => {
  it("gera minuta de ocorrência com título, fatos e prazo", () => {
    const doc = gerarMinutaNotificacao({ ...base, ocorrencia, prazoResposta: "2027-03-20" });
    const md = documentoParaMarkdown(doc);
    expect(doc.titulo).toBe(TITULO_MINUTA_NOTIFICACAO);
    expect(md).toContain("Entrega fora do prazo - item 3");
    expect(md).toContain("Prazo para resposta: 20/03/2027.");
    expect(md).toContain("[PREENCHER: consequências e referência legal e contratual a conferir]");
    expect(md).toContain("Local e data: ____");
  });

  it("gera minuta de penalidade e deixa o prazo a preencher quando ausente", () => {
    const md = documentoParaMarkdown(gerarMinutaNotificacao({ ...base, penalidade, prazoResposta: null }));
    expect(md).toContain("Descumprimento do cronograma - fase 2");
    expect(md).toContain("Cláusula 9 do contrato");
    expect(md).toContain("[PREENCHER: informar o prazo para resposta]");
  });

  it("não usa travessão nem cita artigo de lei", () => {
    for (const dados of [{ ocorrencia }, { penalidade }]) {
      const doc = gerarMinutaNotificacao({ ...base, ...dados });
      const md = documentoParaMarkdown(doc);
      expect(md).not.toMatch(/[–—]/);
      expect(md).not.toMatch(/\bart\.|\bartigo\b|Lei n/i);
    }
  });

  it("exige exatamente um alvo", () => {
    expect(() => gerarMinutaNotificacao({ ...base })).toThrow();
    expect(() => gerarMinutaNotificacao({ ...base, ocorrencia, penalidade })).toThrow();
  });

  it("docx traz título, aviso e assinatura em branco", () => {
    const xml = textoDocx(gerarMinutaNotificacao({ ...base, ocorrencia }));
    expect(xml).toContain("MINUTA DE NOTIFICAÇÃO AO CONTRATADO");
    expect(xml).toContain("Requer revisão humana");
    expect(xml).toContain("Assinatura: ______________________________");
    expect(xml).toContain("[A PREENCHER: consequências e referência legal e contratual a conferir]");
    expect(xml).not.toMatch(/[–—]/);
  });
});
