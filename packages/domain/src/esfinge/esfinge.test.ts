import { describe, it, expect } from "vitest";
import { REGRAS, PERGUNTAS, diagnosticar, detectarCodigos, guiaFluxo, painelPrazos, calcularPrazo, AVISO_DIAGNOSTICO } from "./index";
import { demo } from "./demo";

describe("base", () => {
  it("tem 20 regras únicas, todas não conferidas e TCE-MS", () => {
    expect(REGRAS).toHaveLength(20);
    expect(new Set(REGRAS.map((r) => r.codigo)).size).toBe(20);
    expect(REGRAS.every((r) => r.conferida === false && r.tribunal === "TCE-MS" && r.passos.length > 0)).toBe(true);
  });
  it("datas de orientação no formato YYYY-MM", () => {
    expect(REGRAS.every((r) => /^2026-\d{2}$/.test(r.dataOrientacao))).toBe(true);
  });
  it("gravidades conforme a fonte", () => {
    const g = (c: string) => REGRAS.find((r) => r.codigo === c)?.gravidade;
    expect(g("CON164")).toBe("impeditiva");
    expect(g("CON700")).toBe("alerta");
    expect(g("CON157")).toBe("alerta");
    expect(g("CON708")).toBe("indefinida");
  });
  it("tem 15 perguntas únicas não conferidas com papéis e palavras-chave", () => {
    expect(PERGUNTAS).toHaveLength(15);
    expect(new Set(PERGUNTAS.map((q) => q.id)).size).toBe(15);
    expect(PERGUNTAS.every((q) => !q.conferida && q.papeis.length > 0 && q.palavrasChave.length > 0)).toBe(true);
  });
  it("não afirma tela de ERP específica", () => {
    expect(REGRAS.every((r) => !/fiorilli|betha|quality|staf/i.test(r.ondeNoErp ?? ""))).toBe(true);
  });
});

describe("detectarCodigos", () => {
  it("normaliza variações", () => {
    expect(detectarCodigos("con 708 e CON266")).toEqual(["CON708", "CON266"]);
  });
  it("detecta HTTP 400, CO e FR", () => {
    expect(detectarCodigos("HTTP 400, CO 7011 e FR 799")).toEqual(["HTTP 400", "CO 7011", "FR 799"]);
  });
  it("CON não é lido como CO", () => {
    expect(detectarCodigos("CON708")).toEqual(["CON708"]);
  });
  it("sem duplicatas", () => {
    expect(detectarCodigos("CON708 CON708")).toEqual(["CON708"]);
  });
});

describe("diagnosticar", () => {
  it("reconhece CON708", () => {
    const d = diagnosticar(demo.textos.con708);
    expect(d.regras.map((r) => r.codigo)).toEqual(["CON708"]);
    expect(d.perguntas).toEqual([]);
    expect(d.aviso).toBe(AVISO_DIAGNOSTICO);
  });
  it("HTTP 400 + CON266", () => {
    const d = diagnosticar(demo.textos.http400Con266);
    expect(d.regras.map((r) => r.codigo).sort()).toEqual(["CON266", "HTTP 400"]);
  });
  it("código desconhecido vai a naoReconhecido", () => {
    const d = diagnosticar("CON999 apareceu");
    expect(d.regras).toEqual([]);
    expect(d.naoReconhecido).toEqual(["CON999"]);
  });
  it("FR 799 mapeia para CON642", () => {
    expect(diagnosticar("FR 799").regras[0]?.codigo).toBe("CON642");
  });
  it("pergunta sem código usa palavras-chave", () => {
    const d = diagnosticar(demo.textos.pergunta);
    expect(d.regras).toEqual([]);
    expect(d.perguntas[0]?.id).toBe("F01");
  });
  it("ignora acentos", () => {
    expect(diagnosticar("por que o ofício não aparece").perguntas[0]?.id).toBe("F06");
    expect(diagnosticar("por que o oficio nao aparece").perguntas[0]?.id).toBe("F06");
  });
  it("texto sem relação não devolve nada", () => {
    const d = diagnosticar("xyzzy qwerty");
    expect(d.perguntas).toEqual([]);
    expect(d.regras).toEqual([]);
  });
  it("texto vazio é seguro", () => {
    expect(diagnosticar("").perguntas).toEqual([]);
  });
  it("cessão cai em F15", () => {
    expect(diagnosticar("como registrar cessão de servidor").perguntas[0]?.id).toBe("F15");
  });
});

describe("guiaFluxo", () => {
  it("lista 5 etapas na ordem", () => {
    const g = guiaFluxo("controlador");
    expect(g.etapas.map((e) => e.etapa)).toEqual(["Remessa", "Ratificação do módulo", "Ratificação geral", "Assinaturas", "Ofício e envio final"]);
  });
  it("marca a etapa do papel", () => {
    const g = guiaFluxo("controlador");
    expect(g.etapas.find((e) => e.etapa === "Ratificação geral")?.suaEtapa).toBe(true);
    expect(g.etapas.find((e) => e.etapa === "Remessa")?.suaEtapa).toBe(false);
  });
  it("filtra perguntas pelo papel", () => {
    const g = guiaFluxo("rh");
    expect(g.perguntas.length).toBeGreaterThan(0);
    expect(g.perguntas.every((q) => q.papeis.includes("rh"))).toBe(true);
  });
  it("todo papel tem ao menos uma pergunta", () => {
    for (const p of ["contador", "controlador", "responsavel_modulo", "gestor", "rh", "juridico", "ti_erp"] as const) {
      expect(guiaFluxo(p).perguntas.length).toBeGreaterThan(0);
    }
  });
});

describe("painelPrazos", () => {
  const regra = { diaDoMesSeguinte: 5 };
  const ug = (m: { remetido: boolean; ratificado: boolean; competencia?: string }, tribunal?: "TCE-SC") => ({
    id: "u", nome: "U", tipo: "Executivo", ...(tribunal ? { tribunal } : {}),
    modulos: [{ modulo: "Contábil" as const, competencia: m.competencia ?? "2026-11", remetido: m.remetido, ratificado: m.ratificado }],
  });
  it("calcula prazo do mês seguinte", () => {
    expect(calcularPrazo("2026-11", 5)).toBe("2026-12-05");
    expect(calcularPrazo("2026-12", 5)).toBe("2027-01-05");
  });
  it("limita dia ao fim do mês", () => {
    expect(calcularPrazo("2027-01", 31)).toBe("2027-02-28");
  });
  it("preserva fevereiro de ano bissexto", () => {
    expect(calcularPrazo("2028-01", 31)).toBe("2028-02-29");
  });
  it("recusa competência malformada e mês fora do calendário", () => {
    for (const invalida of ["", "2026-1", "2026-00", "2026-13", "2026-11-20", "2026-11\n", "9999-12"]) {
      expect(() => calcularPrazo(invalida, 5)).toThrow(RangeError);
    }
  });
  it("recusa dias inválidos em vez de ajustar silenciosamente a regra", () => {
    for (const invalido of [-1, 0, 2.5, 32, NaN, Infinity]) {
      expect(() => calcularPrazo("2026-11", invalido)).toThrow(RangeError);
    }
  });
  it("painel recusa data impossível em vez de produzir uma situação falsa", () => {
    for (const invalida of ["2026-02-29", "2026-04-31", "2026-12-00", "2026-12-32", "2026-12-01T12:00:00Z"]) {
      expect(() => painelPrazos([ug({ remetido: false, ratificado: false })], invalida, regra)).toThrow(RangeError);
    }
  });
  it("a_vencer com 3 dias", () => {
    expect(painelPrazos([ug({ remetido: false, ratificado: false })], "2026-12-02", regra)[0]?.situacao).toBe("a_vencer");
  });
  it("limite de 5 dias é a_vencer; 6 é em_dia", () => {
    expect(painelPrazos([ug({ remetido: false, ratificado: false })], "2026-11-30", regra)[0]?.situacao).toBe("a_vencer");
    expect(painelPrazos([ug({ remetido: false, ratificado: false })], "2026-11-29", regra)[0]?.situacao).toBe("em_dia");
  });
  it("prazo no próprio dia ainda não está atrasado", () => {
    expect(painelPrazos([ug({ remetido: false, ratificado: false })], "2026-12-05", regra)[0]?.situacao).toBe("a_vencer");
  });
  it("atrasado após o prazo", () => {
    const l = painelPrazos([ug({ remetido: false, ratificado: false })], "2026-12-06", regra)[0];
    expect(l?.situacao).toBe("atrasado");
    expect(l?.riscoMulta).toBe(false);
  });
  it("concluído quando remetido e ratificado, mesmo após prazo", () => {
    const l = painelPrazos([ug({ remetido: true, ratificado: true })], "2027-01-10", regra)[0];
    expect(l?.situacao).toBe("concluido");
    expect(l?.proximoResponsavel).toBe("controlador");
  });
  it("próximo passo: remessa, depois ratificação", () => {
    expect(painelPrazos([ug({ remetido: false, ratificado: false })], "2026-12-01", regra)[0]?.proximoPasso).toMatch(/remessa/i);
    expect(painelPrazos([ug({ remetido: true, ratificado: false })], "2026-12-01", regra)[0]?.proximoPasso).toMatch(/Ratificar/);
  });
  it("riscoMulta só em TCE-SC atrasado", () => {
    const sc = painelPrazos([ug({ remetido: false, ratificado: false }, "TCE-SC")], "2026-12-10", regra)[0];
    expect(sc?.riscoMulta).toBe(true);
    expect(sc?.nota).toMatch(/TC-289\/2025/);
    const scOk = painelPrazos([ug({ remetido: false, ratificado: false }, "TCE-SC")], "2026-12-01", regra)[0];
    expect(scOk?.riscoMulta).toBe(false);
    const scConcl = painelPrazos([ug({ remetido: true, ratificado: true }, "TCE-SC")], "2026-12-10", regra)[0];
    expect(scConcl?.riscoMulta).toBe(false);
  });
  it("tribunal padrão é TCE-MS", () => {
    expect(painelPrazos([ug({ remetido: false, ratificado: false })], "2026-12-10", regra)[0]?.tribunal).toBe("TCE-MS");
  });
  it("demo: ordena atrasados primeiro e cobre as situações", () => {
    const l = painelPrazos(demo.ugs, demo.hoje, demo.regraPrazo);
    expect(l[0]?.situacao).toBe("atrasado");
    const s = new Set(l.map((x) => x.situacao));
    expect(s.has("atrasado") && s.has("a_vencer") && s.has("em_dia")).toBe(true);
    expect(l.some((x) => x.riscoMulta)).toBe(true);
    expect(demo.ugs).toHaveLength(4);
  });
});
