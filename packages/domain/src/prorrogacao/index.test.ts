import { describe, expect, it } from "vitest";
import { avaliarProrrogacao, janelaPorDias, presumirContinuo, resolverContinuo, somarAnos, AVISO_NAO_CONTINUO } from "./index";

const base = { dataInicio: "2020-01-01", dataFimAtual: "2025-12-31", continuo: true, hoje: "2025-06-01" };

describe("limite decenal", () => {
  it("início + 10 anos e último dia cabível", () => {
    const r = avaliarProrrogacao(base);
    expect(r.limiteDecenal).toBe("2030-01-01");
    expect(r.novaDataFimMaxima).toBe("2029-12-31");
  });
  it("29/02 em ano bissexto cai em 28/02 e o máximo é 27/02", () => {
    expect(somarAnos("2020-02-29", 10)).toBe("2030-02-28");
    expect(avaliarProrrogacao({ ...base, dataInicio: "2020-02-29" }).novaDataFimMaxima).toBe("2030-02-27");
    expect(somarAnos("2020-02-29", 4)).toBe("2024-02-29");
  });
  it("excede só quando a nova data passa do máximo", () => {
    expect(avaliarProrrogacao({ ...base, novaDataFim: "2029-12-31" }).excedeDecenal).toBe(false);
    expect(avaliarProrrogacao({ ...base, novaDataFim: "2030-01-01" }).excedeDecenal).toBe(true);
    expect(avaliarProrrogacao(base).excedeDecenal).toBe(false);
  });
  it("vigência total em anos", () => {
    expect(avaliarProrrogacao({ ...base, novaDataFim: "2024-12-31" }).vigenciaTotalAnos).toBe(5);
    expect(avaliarProrrogacao(base).vigenciaTotalAnos).toBe(6);
  });
  it("rejeita data inválida", () => {
    expect(() => avaliarProrrogacao({ ...base, hoje: "2025-02-30" })).toThrow();
  });
});

describe("janelas", () => {
  it("limites", () => {
    expect(janelaPorDias(-1)).toBe("vencido");
    expect(janelaPorDias(0)).toBe("urgente");
    expect(janelaPorDias(60)).toBe("urgente");
    expect(janelaPorDias(61)).toBe("planejar");
    expect(janelaPorDias(180)).toBe("planejar");
    expect(janelaPorDias(181)).toBe("antecipada");
  });
  it("diasParaFim usa hoje informado", () => {
    const r = avaliarProrrogacao({ ...base, hoje: "2025-12-01" });
    expect(r.diasParaFim).toBe(30);
    expect(r.janela).toBe("urgente");
  });
});

describe("natureza e requisitos", () => {
  it("não contínuo devolve aviso", () => {
    expect(avaliarProrrogacao({ ...base, continuo: false }).aviso).toBe(AVISO_NAO_CONTINUO);
    expect(avaliarProrrogacao(base).aviso).toBeNull();
  });
  it("lista fixa de 4 requisitos, 2 do art. 107 e 2 boas práticas", () => {
    const r = avaliarProrrogacao(base).requisitos;
    expect(r).toHaveLength(4);
    expect(r.filter((x) => x.fonte === "art. 107")).toHaveLength(2);
    expect(r.filter((x) => x.fonte === "boa prática")).toHaveLength(2);
  });
  it("presunção por categoria", () => {
    expect(presumirContinuo("servico")).toBe(true);
    expect(presumirContinuo("bens")).toBe(false);
    expect(presumirContinuo("engenharia")).toBe(false);
  });
});

describe("resolverContinuo", () => {
  it("campo informado vale e não é presumido, mesmo contra a categoria", () => {
    expect(resolverContinuo(true, "bens")).toEqual({ continuo: true, presumido: false });
    expect(resolverContinuo(false, "servico")).toEqual({ continuo: false, presumido: false });
  });
  it("nulo ou indefinido cai na presunção por categoria, marcada como presumida", () => {
    expect(resolverContinuo(null, "servico")).toEqual({ continuo: true, presumido: true });
    expect(resolverContinuo(undefined, "bens")).toEqual({ continuo: false, presumido: true });
  });
  it("contrato de serviço marcado como não contínuo recebe o aviso do art. 107", () => {
    const { continuo } = resolverContinuo(false, "servico");
    expect(avaliarProrrogacao({ ...base, continuo }).aviso).toBe(AVISO_NAO_CONTINUO);
  });
});
