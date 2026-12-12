import { describe, expect, it } from "vitest";
import { csvPublico, filtrosPublicos, montarTabela, secaoPublica, validarSlugPublico, type ContratoPublico } from ".";

describe("portal de transparência", () => {
  it("valida o endereço e trata campo vazio como desligamento", () => {
    expect(validarSlugPublico("orgao-001")).toBe("orgao-001");
    expect(validarSlugPublico("a".repeat(40))).toBe("a".repeat(40));
    expect(validarSlugPublico("")).toBeNull();
    expect(validarSlugPublico(null)).toBeNull();
    for (const valor of ["ab", "a".repeat(41), "Órgão", "abc/def", "abc\n", "demonstracao", undefined, 123]) {
      expect(validarSlugPublico(valor)).toBeUndefined();
    }
    expect(secaoPublica("contratos")).toBe(true);
    expect(secaoPublica("constructor")).toBe(false);
  });

  it("normaliza filtros e rejeita números de página fora do intervalo", () => {
    expect(filtrosPublicos("  ata\0 modelo  ", "3")).toEqual({ q: "ata modelo", pagina: 3 });
    expect(filtrosPublicos("a".repeat(130), "-1")).toEqual({ q: "a".repeat(100), pagina: 1 });
    expect(filtrosPublicos("", "1.5").pagina).toBe(1);
    expect(filtrosPublicos("", "1000001").pagina).toBe(1);
  });

  it("mantém centavos exatos, projeta apenas colunas públicas e neutraliza fórmulas no CSV", () => {
    const contrato = {
      numero: "=2+2", objeto: '  +FUNÇÃO("x"); outro texto', fornecedor: "\n＠SUM(1)",
      cnpj: "00000000000000", valor_global: "9999999999999999.01", vigencia_inicio: "2027-05-01",
      vigencia_fim: new Date("2027-12-31T00:00:00Z"), situacao: "vigente", aditivos: [], dadoPrivado: "não publicar",
    } satisfies ContratoPublico & { dadoPrivado: string };
    expect(montarTabela("contratos", [contrato]).linhas[0]).toContain("R$ 9.999.999.999.999.999,01");
    const csv = csvPublico(montarTabela("contratos", [contrato], true));
    expect(csv).toContain("'=2+2");
    expect(csv).toContain(`"'  +FUNÇÃO(""x""); outro texto"`);
    expect(csv).toContain(`"'\n＠SUM(1)"`);
    expect(csv).toContain("9999999999999999,01;01/05/2027;31/12/2027");
    expect(csv).not.toContain("não publicar");
  });
});
