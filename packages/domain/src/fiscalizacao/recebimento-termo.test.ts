import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { documentoParaMarkdown } from "../planejamento/documentos";
import { documentoParaDocx } from "../planejamento/docx";
import { gerarMinutaTermoRecebimento, TITULO_TERMO_DEFINITIVO, TITULO_TERMO_PROVISORIO, type DadosTermoRecebimento } from "./recebimento-termo";

const base: Omit<DadosTermoRecebimento, "tipo"> = {
  contrato: { numero: "EX-01/2027", objeto: "Manutenção — equipamentos" },
  fornecedor: { nome: "Fornecedor Fictício" },
  recebimento: { data: "2027-04-05", situacao: "conforme", parecer: "Itens conferidos — sem ressalvas." },
  medicao: { numero: 2, competencia: "2027-03-01" },
};
const xml = (d: ReturnType<typeof gerarMinutaTermoRecebimento>) => strFromU8(unzipSync(new Uint8Array(documentoParaDocx(d)))["word/document.xml"]!);

describe("gerarMinutaTermoRecebimento", () => {
  it("gera termo provisório com texto cadastrado sem travessão", () => {
    const doc = gerarMinutaTermoRecebimento({ ...base, tipo: "provisorio" });
    const md = documentoParaMarkdown(doc);
    expect(doc.titulo).toBe(TITULO_TERMO_PROVISORIO);
    expect(md).toContain("Itens conferidos - sem ressalvas.");
    expect(md).toContain("Data do recebimento: 05/04/2027");
    expect(md).toContain("Medição vinculada: nº 2, competência 03/2027");
    expect(md).toContain("Local e data: ____");
    expect(md).not.toContain("Divergências");
    expect(md).not.toMatch(/[—–]/);
    expect(md).not.toMatch(/Lei|art\./);
  });

  it("gera termo definitivo com responsável a preencher", () => {
    const doc = gerarMinutaTermoRecebimento({ ...base, tipo: "definitivo" });
    expect(doc.titulo).toBe(TITULO_TERMO_DEFINITIVO);
    expect(documentoParaMarkdown(doc)).toContain("[PREENCHER: nome e cargo]");
  });

  it("inclui divergências e providências a preencher quando divergente", () => {
    const doc = gerarMinutaTermoRecebimento({
      ...base, tipo: "provisorio",
      recebimento: { ...base.recebimento, situacao: "divergente", divergencias: ["Item 2 – quantidade menor"] },
    });
    const md = documentoParaMarkdown(doc);
    expect(md).toContain("Item 2 - quantidade menor");
    expect(md).toContain("[PREENCHER: providências e prazo para correção]");
  });

  it("deixa verificação a preencher quando não há parecer e gera docx ABNT", () => {
    const doc = gerarMinutaTermoRecebimento({ ...base, tipo: "definitivo", medicao: null, recebimento: { data: "2027-04-05", situacao: "conforme" } });
    const x = xml(doc);
    expect(x).toContain("MINUTA DE TERMO DE RECEBIMENTO DEFINITIVO");
    expect(x).toContain("A PREENCHER: descrever a verificação realizada");
    expect(x).toContain("Requer revisão humana");
    expect(x).toContain("Contratado: ______");
    expect(xml(gerarMinutaTermoRecebimento({ ...base, tipo: "provisorio" }))).toContain("MINUTA DE TERMO DE RECEBIMENTO PROVISÓRIO");
  });
});
