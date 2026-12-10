import { describe, expect, it } from "vitest";
import { percentualSobreValorGlobal, situacaoGarantia, validarGarantia, venceAntesDoFimDoContrato } from "./index";

describe("situacaoGarantia", () => {
  const hoje = "2026-12-10";
  it("vencida, vence em até 30 dias e ok", () => {
    expect(situacaoGarantia({ vencimento: "2026-12-09" }, hoje)).toBe("vencida");
    expect(situacaoGarantia({ vencimento: "2026-12-10" }, hoje)).toBe("vence_em_breve");
    expect(situacaoGarantia({ vencimento: "2027-01-09" }, hoje)).toBe("vence_em_breve");
    expect(situacaoGarantia({ vencimento: "2027-01-10" }, hoje)).toBe("ok");
  });
  it("liberada e executada não alertam", () => {
    expect(situacaoGarantia({ vencimento: "2020-01-01", situacao: "liberada" }, hoje)).toBe("liberada");
    expect(situacaoGarantia({ vencimento: "2020-01-01", situacao: "executada" }, hoje)).toBe("executada");
  });
});

describe("percentualSobreValorGlobal", () => {
  it("calcula o percentual informativo", () => {
    expect(percentualSobreValorGlobal(500_000, "100000.00")).toBe(5);
    expect(percentualSobreValorGlobal(333_333, 100000)).toBe(3.33);
  });
  it("devolve nulo sem valor global válido", () => {
    expect(percentualSobreValorGlobal(100, "0")).toBeNull();
    expect(percentualSobreValorGlobal(100, "abc")).toBeNull();
  });
});

describe("venceAntesDoFimDoContrato", () => {
  it("só para garantia vigente com vencimento antes do fim", () => {
    expect(venceAntesDoFimDoContrato({ vencimento: "2027-06-30" }, "2027-12-31")).toBe(true);
    expect(venceAntesDoFimDoContrato({ vencimento: "2027-12-31" }, "2027-12-31")).toBe(false);
    expect(venceAntesDoFimDoContrato({ vencimento: "2027-06-30", situacao: "liberada" }, "2027-12-31")).toBe(false);
  });
});

describe("validarGarantia", () => {
  const base = { modalidade: "seguro_garantia", valor: "5.000,50", inicio: "2026-01-01", vencimento: "2027-01-01", emissor: "  Seguradora  Exemplo ", numeroDocumento: " 123 " };
  it("aceita e converte para centavos", () => {
    expect(validarGarantia(base)).toEqual({ ok: true, modalidade: "seguro_garantia", valorCentavos: 500_050, emissor: "Seguradora Exemplo", numeroDocumento: "123", inicio: "2026-01-01", vencimento: "2027-01-01" });
    expect(validarGarantia({ ...base, valor: 100 })).toMatchObject({ ok: true, valorCentavos: 10_000 });
    expect(validarGarantia({ ...base, valor: 12.5 })).toMatchObject({ ok: true, valorCentavos: 1_250 });
    expect(validarGarantia({ ...base, valor: "12.5" })).toMatchObject({ ok: true, valorCentavos: 1_250 });
    expect(validarGarantia({ ...base, valor: "1.234,56" })).toMatchObject({ ok: true, valorCentavos: 123_456 });
    expect(validarGarantia({ ...base, valor: "1.234" })).toMatchObject({ ok: true, valorCentavos: 123_400 });
  });
  it("recusa modalidade, valor e datas inválidos", () => {
    expect(validarGarantia({ ...base, modalidade: "outra" }).ok).toBe(false);
    expect(validarGarantia({ ...base, valor: "0" }).ok).toBe(false);
    expect(validarGarantia({ ...base, valor: "" }).ok).toBe(false);
    expect(validarGarantia({ ...base, vencimento: "2026-02-30" }).ok).toBe(false);
    expect(validarGarantia({ ...base, vencimento: "2025-12-31" }).ok).toBe(false);
  });
});
