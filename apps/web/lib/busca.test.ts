import { describe, expect, it } from "vitest";
import { destacar, escaparLike, normalizarTermo, padraoLike, trecho } from "./busca";

describe("normalizarTermo", () => {
  it("apara espaços e aceita 2 a 80 caracteres", () => {
    expect(normalizarTermo("  ipê  ")).toBe("ipê");
    expect(normalizarTermo("ab")).toBe("ab");
    expect(normalizarTermo("a".repeat(80))).toHaveLength(80);
  });
  it("rejeita termo curto, longo ou inválido", () => {
    expect(normalizarTermo("a")).toBeNull();
    expect(normalizarTermo("   a   ")).toBeNull();
    expect(normalizarTermo("")).toBeNull();
    expect(normalizarTermo("a".repeat(81))).toBeNull();
    expect(normalizarTermo(undefined)).toBeNull();
    expect(normalizarTermo(["ab"])).toBeNull();
  });
});

describe("escaparLike", () => {
  it("escapa %, _ e barra invertida", () => {
    expect(escaparLike("100%")).toBe("100\\%");
    expect(escaparLike("a_b")).toBe("a\\_b");
    expect(escaparLike("a\\b")).toBe("a\\\\b");
    expect(escaparLike("%_\\")).toBe("\\%\\_\\\\");
  });
  it("monta padrão sem acento e em minúsculas", () => {
    expect(padraoLike("IPÊ_%")).toBe("%ipe\\_\\%%");
  });
});

describe("destacar", () => {
  it("ignora acento e caixa preservando o texto original", () => {
    expect(destacar("Reforma do Ipê Amarelo", "IPE")).toEqual([
      { texto: "Reforma do ", destaque: false },
      { texto: "Ipê", destaque: true },
      { texto: " Amarelo", destaque: false },
    ]);
    expect(destacar("ação", "acao")).toEqual([{ texto: "ação", destaque: true }]);
  });
  it("marca várias ocorrências e trata % literal", () => {
    expect(destacar("10% de 10%", "%").filter((p) => p.destaque)).toHaveLength(2);
    expect(destacar("sem", "xx")).toEqual([{ texto: "sem", destaque: false }]);
  });
});

describe("trecho", () => {
  it("recorta em torno do termo", () => {
    const t = trecho("x".repeat(200) + " alvo " + "y".repeat(200), "alvo", 60);
    expect(t).toContain("alvo");
    expect(t.startsWith("…") && t.endsWith("…")).toBe(true);
  });
  it("mantém texto curto", () => expect(trecho("curto  texto", "curto")).toBe("curto texto"));
});
