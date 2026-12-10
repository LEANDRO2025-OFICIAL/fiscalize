import { describe, expect, it } from "vitest";
import { NOTA_FERIADOS, NOTA_FERIADOS_ORGAO, classificarTipo, prazoDefesaMulta, validarSancao } from "./index";

const multa = (valorMulta: number) => validarSancao({ tipo: "multa", valorMulta, valorContrato: 100000 });

describe("multa (art. 156, §3º)", () => {
  it("0,5% exato é aceito", () => expect(multa(500).ok).toBe(true));
  it("30% exato é aceito", () => expect(multa(30000).ok).toBe(true));
  it("1 centavo abaixo de 0,5% avisa", () => expect(multa(499.99).avisos[0]).toMatch(/abaixo de 0,5%/));
  it("1 centavo acima de 30% avisa", () => {
    const r = multa(30000.01);
    expect(r.ok).toBe(false);
    expect(r.avisos[0]).toMatch(/acima de 30%/);
  });
  it("sem valor de contrato avisa", () => expect(validarSancao({ tipo: "multa", valorMulta: 10, valorContrato: 0 }).ok).toBe(false));
});

describe("impedimento (§4º)", () => {
  it("36 meses ok", () => expect(validarSancao({ tipo: "impedimento", valorContrato: 1, prazoMeses: 36 }).ok).toBe(true));
  it("37 meses avisa", () => expect(validarSancao({ tipo: "impedimento", valorContrato: 1, prazoMeses: 37 }).ok).toBe(false));
});

describe("inidoneidade (§5º e §6º)", () => {
  const r = (prazoMeses: number) => validarSancao({ tipo: "inidoneidade", valorContrato: 1, prazoMeses });
  it("35 meses avisa prazo", () => expect(r(35).avisos.some((a) => a.includes("3 a 6 anos"))).toBe(true));
  it("72 meses só traz o aviso de análise jurídica", () => {
    expect(r(72).avisos).toHaveLength(1);
    expect(r(72).avisos[0]).toMatch(/análise jurídica/);
  });
  it("73 meses avisa prazo", () => expect(r(73).avisos).toHaveLength(2));
});

describe("prazoDefesaMulta (art. 157)", () => {
  it("15 dias úteis atravessando fins de semana", () => {
    // intimação na segunda 2026-12-07: 15 úteis terminam na segunda 2026-12-28
    expect(prazoDefesaMulta("2026-12-07").dataFinal).toBe("2026-12-28");
  });
  it("começa no dia útil seguinte quando a intimação é na sexta", () => {
    expect(prazoDefesaMulta("2026-12-04").dataFinal).toBe("2026-12-25");
  });
  it("exclui feriado informado e troca a nota pela dos feriados do órgão", () => {
    const r = prazoDefesaMulta("2026-12-07", ["2026-12-25"]);
    expect(r.dataFinal).toBe("2026-12-29");
    expect(r.nota).toBe(NOTA_FERIADOS_ORGAO);
  });
  it("lista vazia mantém a nota de feriados não cadastrados", () => {
    expect(prazoDefesaMulta("2026-12-07", []).nota).toBe(NOTA_FERIADOS);
    expect(prazoDefesaMulta("2026-12-07").nota).toMatch(/feriados locais não cadastrados/);
  });
});

describe("classificarTipo", () => {
  it("reconhece tipos", () => {
    expect(classificarTipo("Multa")).toBe("multa");
    expect(classificarTipo("Impedimento de licitar e contratar")).toBe("impedimento");
    expect(classificarTipo("Declaração de inidoneidade")).toBe("inidoneidade");
    expect(classificarTipo("Advertência")).toBe("outra");
  });
});
