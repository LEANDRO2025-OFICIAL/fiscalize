import { describe, expect, it } from "vitest";
import { DISPOSITIVOS, FONTES, REGRAS, buscarRegra, diagnosticar, extrairRegras, lerOcorrencias, relatorioPorEnte } from "./index";

describe("base de regras (Manual e-Sfinge 2026 v2.0)", () => {
  it("traz as 333 regras do capítulo 13, sem código repetido", () => {
    expect(REGRAS).toHaveLength(333);
    expect(new Set(REGRAS.map((r) => r.codigo)).size).toBe(333);
  });
  it("toda regra aponta para fonte e dispositivos que existem", () => {
    const fontes = new Set(FONTES.map((f) => f.id));
    const disp = new Set(DISPOSITIVOS.map((d) => d.id));
    for (const r of REGRAS) {
      expect(fontes.has(r.fonteId), r.codigo).toBe(true);
      expect(r.localNaFonte).toMatch(/Capítulo 13.*p\. \d{3}/);
      for (const d of r.dispositivos) expect(disp.has(d), `${r.codigo} ${d}`).toBe(true);
    }
  });
  it("toda regra tem explicação clara e de 2 a 4 passos, sem citar norma inventada", () => {
    for (const r of REGRAS) {
      expect(r.significado.length, r.codigo).toBeGreaterThan(20);
      expect(r.comoCorrigir.length, r.codigo).toBeGreaterThanOrEqual(2);
      expect(r.comoCorrigir.length, r.codigo).toBeLessThanOrEqual(4);
      expect(`${r.significado} ${r.comoCorrigir.join(" ")}`, r.codigo).not.toMatch(/—|\bart\.\s?\d|Acórdão/);
    }
  });
  it("toda fonte tem URL oficial do TCE-MS e data de conferência", () => {
    for (const f of FONTES) {
      expect(f.url).toMatch(/^https:\/\/[a-z.-]*tce\.ms\.gov\.br\//);
      expect(f.conferidaEm).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
  it("mantém a severidade publicada no manual", () => {
    expect(buscarRegra("CON164")?.severidade).toBe("impeditiva");
    expect(buscarRegra("CON229")?.severidade).toBe("nao_impeditiva"); // virou alerta em 06/05/2025, segundo o histórico do manual
    expect(buscarRegra("CON164")?.modulo).toBe("Execução Orçamentária");
    expect(buscarRegra("con 164")?.codigo).toBe("CON164");
  });
  it("art. 16 segue a redação da Res. 303/2026 (dia 25 e último dia)", () => {
    const d = DISPOSITIVOS.find((x) => x.id === "R225-16-1");
    expect(d?.fonteId).toBe("RES-303-2026");
    expect(d?.resumo).toMatch(/dia 25/);
  });
});

describe("extrator do capítulo 13", () => {
  const texto = [
    "=== PAGINA 900 ===", "Manual do Sistema de Fiscalização Integrada de Gestão", "Versão 9.9 - 01/01/2099 – Exercício 2099", "900/999",
    "13. REGRAS DE CONSISTÊNCIAS", "13.2 EXECUÇÃO ORÇAMENTÁRIA",
    "Histórico das Alterações:", "01/01/2099: Alteração da CON998 - Teste qualquer.",
    "Fase/Assunto Descrição Condição Severidade",
    "Empenho CON998 - Verifica algo do empenho Caso o empenho não tenha algo. Impeditivo",
    "Empenho", "CON999 - Verifica outra coisa", "Caso falte outra coisa", "=== PAGINA 901 ===", "901/999", "no mesmo mês. Alerta",
    "14. HISTÓRICO DE ALTERAÇÕES", "Empenho CON997 - Fora do capítulo Caso nada. Impeditivo",
  ].join("\n");
  it("lê fase, descrição, condição, severidade e página; ignora histórico e capítulo 14", () => {
    const r = extrairRegras(texto);
    expect(r.map((x) => x.codigo)).toEqual(["CON998", "CON999"]);
    expect(r[0]).toMatchObject({ fase: "Empenho", descricao: "Verifica algo do empenho", condicao: "Caso o empenho não tenha algo.", severidade: "impeditiva", pagina: 900, modulo: "Execução Orçamentária" });
    expect(r[1]).toMatchObject({ condicao: "Caso falte outra coisa no mesmo mês.", severidade: "nao_impeditiva" });
  });
});

describe("leitura do retorno", () => {
  it("acha códigos em texto livre, com espaço ou hífen", () => {
    const o = lerOcorrencias("Pacote recusado\nCON164 - contrato não localizado\nregra CON-229 e CON 700");
    expect(o.map((x) => x.codigo)).toEqual(["CON164", "CON229", "CON700"]);
    expect(o[0]?.linha).toBe(2);
  });
  it("lê JSON de retorno e guarda ente e competência", () => {
    const json = JSON.stringify({ unidadeGestora: "UG: Prefeitura Municipal de Exemplo", resultados: [
      { regra: "CON164", competencia: "03/2026", mensagem: "Contrato não encontrado" },
      { regra: "CON229", competencia: "03/2026" },
    ] });
    const o = lerOcorrencias(json);
    expect(o).toHaveLength(2);
    expect(o[0]).toMatchObject({ codigo: "CON164", competencia: "2026-03", ente: "Prefeitura Municipal de Exemplo" });
  });
  it("não acha nada em texto sem código", () => {
    expect(lerOcorrencias("tudo certo")).toEqual([]);
  });
});

describe("diagnóstico", () => {
  it("põe impeditivas primeiro, separa não reconhecidos e cita a norma do efeito", () => {
    const d = diagnosticar("CON229 alerta\nCON164 contrato\nCON164 outro\nCON001x\nCON990 desconhecido");
    expect(d.itens.map((i) => i.codigo)).toEqual(["CON164", "CON990", "CON229"]);
    expect(d.naoReconhecidos).toEqual(["CON990"]);
    expect(d.impeditivas).toBe(1);
    expect(d.naoImpeditivas).toBe(1);
    expect(d.totalOcorrencias).toBe(4);
    const imp = d.itens[0]!;
    expect(imp.ocorrencias).toHaveLength(2);
    expect(imp.fonte?.id).toBe("MANUAL-2026-V2");
    expect(imp.dispositivos.map((x) => x.local)).toContain("art. 14, § 1º");
    expect(imp.efeito).toMatch(/não é aceito/);
  });
  it("relatório por ente agrupa ocorrências", () => {
    const txt = "UG: Município Fictício A\nCON164\nCON229\nUG: Município Fictício B\nCON229";
    const r = relatorioPorEnte(txt);
    expect(r[0]).toMatchObject({ ente: "Município Fictício A", ocorrencias: 2, impeditivas: 1 });
    expect(r[1]).toMatchObject({ ente: "Município Fictício B", ocorrencias: 1, impeditivas: 0 });
  });
});
