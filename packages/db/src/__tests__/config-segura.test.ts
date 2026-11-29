import { describe, it, expect } from "vitest";
import { segredoDeSessao, valorOuPadraoLocal } from "../config-segura";

const env = (o: Record<string, string>) => o as unknown as NodeJS.ProcessEnv;

describe("config segura (falha fechado)", () => {
  it("sem NODE_ENV não aceita segredo padrão", () => {
    expect(() => segredoDeSessao(env({}))).toThrow();
    expect(() => segredoDeSessao(env({ NODE_ENV: "production", AUTH_SECRET: "curto" }))).toThrow();
    expect(() => segredoDeSessao(env({ NODE_ENV: "production", AUTH_SECRET: "your-secret-key-here-min-32-chars" }))).toThrow();
  });
  it("aceita segredo forte e padrão só em development/test", () => {
    expect(segredoDeSessao(env({ NODE_ENV: "production", AUTH_SECRET: "x".repeat(48) }))).toBe("x".repeat(48));
    expect(segredoDeSessao(env({ NODE_ENV: "development" }))).toContain("desenvolvimento");
  });
  it("credencial padrão do S3/DB não vale fora de dev", () => {
    expect(() => valorOuPadraoLocal("S3_ACCESS_KEY_ID", "minioadmin", env({ NODE_ENV: "production" }))).toThrow();
    expect(() => valorOuPadraoLocal("S3_ACCESS_KEY_ID", "minioadmin", env({}))).toThrow();
    expect(valorOuPadraoLocal("S3_ACCESS_KEY_ID", "minioadmin", env({ NODE_ENV: "test" }))).toBe("minioadmin");
    expect(valorOuPadraoLocal("S3_ACCESS_KEY_ID", "minioadmin", env({ NODE_ENV: "production", S3_ACCESS_KEY_ID: "k" }))).toBe("k");
  });
});
