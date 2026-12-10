import { describe, expect, it } from "vitest";
import { exigeAtencao, mapaCalor, nivelRisco, pontuacaoRisco, validarAtualizacao, validarRisco } from "./index";

describe("nivelRisco", () => {
  it("classifica nas fronteiras", () => {
    expect(nivelRisco(1, 1)).toBe("baixo");
    expect(nivelRisco(2, 2)).toBe("baixo");
    expect(nivelRisco(1, 5)).toBe("medio");
    expect(nivelRisco(3, 3)).toBe("medio");
    expect(nivelRisco(2, 5)).toBe("alto");
    expect(nivelRisco(3, 4)).toBe("alto");
    expect(nivelRisco(3, 5)).toBe("critico");
    expect(nivelRisco(5, 5)).toBe("critico");
  });
  it("recusa fora da escala", () => {
    expect(() => nivelRisco(0, 3)).toThrow();
    expect(() => nivelRisco(3, 6)).toThrow();
    expect(() => pontuacaoRisco(2.5, 3)).toThrow();
  });
  it("é simétrico", () => {
    for (let p = 1; p <= 5; p++) for (let i = 1; i <= 5; i++) expect(nivelRisco(p, i)).toBe(nivelRisco(i, p));
  });
});

describe("mapaCalor", () => {
  it("tem 5x5, probabilidade 5 no topo, e conta só não encerrados", () => {
    const m = mapaCalor([{ probabilidade: 5, impacto: 5, situacao: "aberto" }, { probabilidade: 5, impacto: 5, situacao: "mitigado" }, { probabilidade: 5, impacto: 5, situacao: "encerrado" }, { probabilidade: 1, impacto: 2 }]);
    expect(m).toHaveLength(5);
    expect(m.every((l) => l.length === 5)).toBe(true);
    expect(m[0]![4]).toMatchObject({ probabilidade: 5, impacto: 5, nivel: "critico", quantidade: 2 });
    expect(m[4]![1]).toMatchObject({ probabilidade: 1, impacto: 2, nivel: "baixo", quantidade: 1 });
    expect(m.flat().reduce((s, c) => s + c.quantidade, 0)).toBe(3);
  });
});

describe("exigeAtencao", () => {
  it("só alto ou crítico abertos", () => {
    expect(exigeAtencao({ probabilidade: 4, impacto: 4, situacao: "aberto" })).toBe(true);
    expect(exigeAtencao({ probabilidade: 2, impacto: 5, situacao: "aberto" })).toBe(true);
    expect(exigeAtencao({ probabilidade: 3, impacto: 3, situacao: "aberto" })).toBe(false);
    expect(exigeAtencao({ probabilidade: 5, impacto: 5, situacao: "mitigado" })).toBe(false);
  });
});

describe("validarRisco", () => {
  const ok = { descricao: " Atraso na entrega ", probabilidade: 3, impacto: 4, alocacao: "contratada" };
  it("aceita e normaliza", () => expect(validarRisco(ok)).toMatchObject({ ok: true, descricao: "Atraso na entrega", causa: null, situacao: "aberto" }));
  it.each([
    [{ ...ok, descricao: "  " }, "Descreva o risco."],
    [{ ...ok, probabilidade: 6 }, "Probabilidade deve ser de 1 a 5."],
    [{ ...ok, impacto: "3" }, "Impacto deve ser de 1 a 5."],
    [{ ...ok, alocacao: "x" }, "Alocação inválida."],
    [{ ...ok, situacao: "x" }, "Situação inválida."],
  ])("recusa %j", (corpo, erro) => expect(validarRisco(corpo)).toEqual({ ok: false, erro }));
  it("recusa corpo nulo", () => expect(validarRisco(null).ok).toBe(false));
});

describe("validarAtualizacao", () => {
  it("restrito aceita situação e resposta", () => expect(validarAtualizacao({ situacao: "mitigado", resposta: " plano " }, true)).toEqual({ ok: true, campos: { situacao: "mitigado", resposta: "plano" } }));
  it("restrito recusa outros campos", () => expect(validarAtualizacao({ impacto: 1 }, true).ok).toBe(false));
  it("completo aceita parcial e recusa vazio ou inválido", () => {
    expect(validarAtualizacao({ impacto: 2 }, false)).toEqual({ ok: true, campos: { impacto: 2 } });
    expect(validarAtualizacao({}, false).ok).toBe(false);
    expect(validarAtualizacao({ impacto: 9 }, false).ok).toBe(false);
    expect(validarAtualizacao({ foo: 1 }, false).ok).toBe(false);
  });
});
