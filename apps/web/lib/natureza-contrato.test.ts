import { describe, expect, it } from "vitest";
import { continuoParaEntrada, validarNatureza } from "./natureza-contrato";

describe("validarNatureza", () => {
  it("sem campos: não informado e sem reforma", () => expect(validarNatureza({})).toEqual({ ok: true, continuo: null, reforma: false }));
  it("sim, não e não informado", () => {
    expect(validarNatureza({ continuo: "sim" })).toMatchObject({ ok: true, continuo: true });
    expect(validarNatureza({ continuo: "nao" })).toMatchObject({ ok: true, continuo: false });
    expect(validarNatureza({ continuo: "nao_informado" })).toMatchObject({ ok: true, continuo: null });
    expect(validarNatureza({ continuo: false })).toMatchObject({ ok: true, continuo: false });
  });
  it("valor desconhecido é recusado", () => {
    expect(validarNatureza({ continuo: "talvez" })).toMatchObject({ ok: false });
    expect(validarNatureza({ continuo: 1 })).toMatchObject({ ok: false });
  });
  it("reforma só aceita booleano", () => {
    expect(validarNatureza({ reforma: true })).toMatchObject({ ok: true, reforma: true });
    expect(validarNatureza({ reforma: "true" })).toMatchObject({ ok: false });
  });
  it("converte para a entrada do formulário", () => {
    expect([true, false, null, undefined].map(continuoParaEntrada)).toEqual(["sim", "nao", "nao_informado", "nao_informado"]);
  });
});
