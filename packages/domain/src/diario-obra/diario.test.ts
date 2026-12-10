import { describe, expect, it } from "vitest";
import { LIMITE_TEXTO, permiteEdicao, resumirMes, validarComplemento, validarRegistro } from "./index";

const base = { data: "2028-02-29", clima: "bom", efetivoProprio: 2, efetivoTerceiros: 1, servicosExecutados: "  Montagem  " };

describe("diário de obra", () => {
  it("aceita dia bissexto, efetivo zero e normaliza os textos", () => {
    expect(validarRegistro({ ...base, efetivoProprio: 0, ocorrencias: " ", equipamentos: " Grua\n" })).toEqual({
      ok: true,
      valor: { ...base, efetivoProprio: 0, servicosExecutados: "Montagem", ocorrencias: null, equipamentos: "Grua" },
    });
  });

  it.each([
    { data: "2026-02-29" }, { data: "0000-02-29" }, { data: "2028-02-29\n" },
    { clima: "sol" }, { clima: "toString" }, { efetivoProprio: -1 },
    { efetivoTerceiros: 0.5 }, { efetivoProprio: "2" }, { efetivoTerceiros: 2_147_483_648 },
    { servicosExecutados: "  " }, { ocorrencias: {} }, { equipamentos: "a".repeat(LIMITE_TEXTO + 1) },
    { ocorrencias: "a\0b" },
  ])("recusa campo inválido (%j)", (parcial) => {
    expect(validarRegistro({ ...base, ...parcial }).ok).toBe(false);
  });

  it("valida o texto do complemento", () => {
    expect(validarComplemento("  Ajuste\n")).toEqual({ ok: true, valor: "Ajuste" });
    for (const texto of [null, "  ", true, "a\0b", "a".repeat(LIMITE_TEXTO + 1)]) {
      expect(validarComplemento(texto).ok).toBe(false);
    }
  });

  it("permite editar até imediatamente antes de completar 48 horas", () => {
    const criadoEm = new Date("2026-01-01T03:30:00Z");
    expect(permiteEdicao(criadoEm, new Date("2026-01-03T03:29:59.999Z"))).toBe(true);
    expect(permiteEdicao(criadoEm, new Date("2026-01-03T03:30:00Z"))).toBe(false);
  });

  it("conta somente os dias impraticáveis da competência e calcula a média por dia registrado", () => {
    const registros = [
      { data: "2028-02-01", clima: "impraticavel", efetivoProprio: 0, efetivoTerceiros: 0 },
      { data: "2028-02-29", clima: "chuva_forte", efetivoProprio: 2, efetivoTerceiros: 1 },
      { data: "2028-03-01", clima: "impraticavel", efetivoProprio: 30, efetivoTerceiros: 30 },
    ] as const;
    expect(resumirMes(registros, "2028-02")).toEqual({ diasRegistrados: 2, diasImpraticaveis: 1, efetivoMedio: 1.5 });
    expect(resumirMes(registros, "2028-04")).toBeNull();
  });
});
