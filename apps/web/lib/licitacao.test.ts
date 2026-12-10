import { describe, it, expect } from "vitest";
import { validarLicitacao, dataValida, LIMITE_NUMERO, LIMITE_OBJETO, LIMITE_EDITAL } from "./licitacao";

const base = { numero: "PREGAO 001/2026", objeto: "Aquisição de material de escritório", modalidade: "pregao", criterio: "menor_preco", dataAbertura: "2026-03-01", dataEncerramento: "2026-03-10" };
const erro = (o: Record<string, unknown>) => {
  const r = validarLicitacao({ ...base, ...o });
  return r.ok ? null : r.erro;
};

describe("validarLicitacao", () => {
  it("aceita entrada mínima e aplica situação aberta", () => {
    const r = validarLicitacao(base);
    expect(r).toEqual({ ok: true, dados: { ...base, situacao: "aberta", valorEstimado: null, edital: null } });
  });
  it("apara espaços e aceita valor com 2 casas", () => {
    const r = validarLicitacao({ ...base, numero: "  X 1  ", valorEstimado: "1234.5", edital: " https://x.exemplo/e " });
    expect(r.ok && r.dados).toMatchObject({ numero: "X 1", valorEstimado: "1234.50", edital: "https://x.exemplo/e" });
  });
  it("rejeita corpo não objeto", () => {
    expect(validarLicitacao(null).ok).toBe(false);
    expect(validarLicitacao([]).ok).toBe(false);
  });
  it("número e objeto obrigatórios", () => {
    expect(erro({ numero: "  " })).toMatch(/número e objeto/);
    expect(erro({ objeto: "" })).toMatch(/número e objeto/);
  });
  it("rejeita acima do limite sem truncar, aceita no limite", () => {
    expect(erro({ numero: "a".repeat(LIMITE_NUMERO + 1) })).toMatch(/número/);
    expect(erro({ objeto: "a".repeat(LIMITE_OBJETO + 1) })).toMatch(/objeto/);
    expect(erro({ edital: "a".repeat(LIMITE_EDITAL + 1) })).toMatch(/edital/);
    expect(erro({ numero: "a".repeat(LIMITE_NUMERO), objeto: "a".repeat(LIMITE_OBJETO), edital: "a".repeat(LIMITE_EDITAL) })).toBeNull();
  });
  it("modalidade, critério e situação só dos enums", () => {
    expect(erro({ modalidade: "outra" })).toMatch(/Modalidade/);
    expect(erro({ modalidade: undefined })).toMatch(/Modalidade/);
    expect(erro({ criterio: "x" })).toMatch(/Critério/);
    expect(erro({ situacao: "x" })).toMatch(/Situação/);
    expect(erro({ situacao: "homologada" })).toBeNull();
  });
  it("valor: positivo, até 2 casas, limite", () => {
    expect(erro({ valorEstimado: 100.5 })).toBeNull();
    expect(erro({ valorEstimado: "10.00" })).toBeNull();
    expect(erro({ valorEstimado: "10.001" })).toMatch(/Valor/);
    expect(erro({ valorEstimado: 0.001 })).toMatch(/Valor/);
    expect(erro({ valorEstimado: 0 })).toMatch(/Valor/);
    expect(erro({ valorEstimado: -5 })).toMatch(/Valor/);
    expect(erro({ valorEstimado: "abc" })).toMatch(/Valor/);
    expect(erro({ valorEstimado: Infinity })).toMatch(/Valor/);
    expect(erro({ valorEstimado: 2e12 })).toMatch(/Valor/);
    expect(erro({ valorEstimado: "" })).toBeNull();
  });
  it("datas YYYY-MM-DD reais, encerramento >= abertura", () => {
    expect(dataValida("2026-02-29")).toBe(false);
    expect(dataValida("2028-02-29")).toBe(true);
    expect(dataValida("2026-13-01")).toBe(false);
    expect(erro({ dataAbertura: "01/03/2026" })).toMatch(/abertura/);
    expect(erro({ dataEncerramento: "2026-02-30" })).toMatch(/encerramento/);
    expect(erro({ dataEncerramento: "2026-02-28" })).toMatch(/anterior/);
    expect(erro({ dataEncerramento: base.dataAbertura })).toBeNull();
  });
});
