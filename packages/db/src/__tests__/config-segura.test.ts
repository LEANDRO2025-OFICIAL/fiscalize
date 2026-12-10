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

import { validarSeed } from "../config-segura";
describe("seed seguro", () => {
  it("recusa produção sem opt-out e exige SENHA_DEMO fora de dev/test", () => {
    expect(() => validarSeed(env({ NODE_ENV: "production", SENHA_DEMO: "x" }))).toThrow(/produção/);
    expect(validarSeed(env({ NODE_ENV: "production", SEED_PERMITIR_PRODUCAO: "1", SENHA_DEMO: "Forte#Senha2026" }))).toBe("Forte#Senha2026");
    expect(() => validarSeed(env({ NODE_ENV: "production", SEED_PERMITIR_PRODUCAO: "1" }))).toThrow(/SENHA_DEMO/);
    expect(() => validarSeed(env({}))).toThrow(/SENHA_DEMO/);
    expect(validarSeed(env({ NODE_ENV: "development" }))).toBe("Demo@2026");
  });
});

import { senhaDemoForte, validarAlvoSeed } from "../config-segura";
describe("seed em produção", () => {
  const prod = { NODE_ENV: "production", SEED_PERMITIR_PRODUCAO: "1" };
  it("rejeita SENHA_DEMO fraca em produção e aceita forte", () => {
    for (const fraca of ["Curta@1a", "semnumerosimbolo", "SemSimbolo12345", "123456789012!", "Demo@2026"])
      expect(() => validarSeed(env({ ...prod, SENHA_DEMO: fraca }))).toThrow(/fraca/);
    expect(validarSeed(env({ ...prod, SENHA_DEMO: "Forte#Senha2026" }))).toBe("Forte#Senha2026");
    expect(senhaDemoForte("abc123!@#xyz")).toBe(true);
  });
  it("em dev/test a senha curta continua valendo", () => {
    expect(validarSeed(env({ NODE_ENV: "development", SENHA_DEMO: "x" }))).toBe("x");
  });
  it("recusa em produção usuário demo existente em outra organização", () => {
    const esperado = { "admin@exemplo.gov.br": "org-demo" };
    expect(() => validarAlvoSeed([{ email: "admin@exemplo.gov.br", organizacaoId: "org-real" }], esperado, env(prod))).toThrow(/outra organização/);
    expect(() => validarAlvoSeed([{ email: "admin@exemplo.gov.br", organizacaoId: "org-demo" }], esperado, env(prod))).not.toThrow();
    expect(() => validarAlvoSeed([], esperado, env(prod))).not.toThrow();
  });
  it("em dev/test não restringe", () => {
    expect(() => validarAlvoSeed([{ email: "admin@exemplo.gov.br", organizacaoId: "x" }], { "admin@exemplo.gov.br": "y" }, env({ NODE_ENV: "development" }))).not.toThrow();
  });
});

import { validarOrganizacaoDemo, ORGAO_DEMO } from "../config-segura";
describe("seed fora de dev/test (staging ou NODE_ENV ausente)", () => {
  const staging = { NODE_ENV: "staging", SEED_PERMITIR_PRODUCAO: "1" };
  it("exige senha forte também em staging e com NODE_ENV ausente", () => {
    expect(() => validarSeed(env({ NODE_ENV: "staging", SENHA_DEMO: "Demo@2026" }))).toThrow(/fraca/);
    expect(() => validarSeed(env({ SENHA_DEMO: "Demo@2026" }))).toThrow(/fraca/);
    expect(validarSeed(env({ ...staging, SENHA_DEMO: "Forte#Senha2026" }))).toBe("Forte#Senha2026");
  });
  it("recusa usuário demo de outra organização em staging e com NODE_ENV ausente", () => {
    const esperado = { "admin@exemplo.gov.br": "org-demo" };
    const real = [{ email: "admin@exemplo.gov.br", organizacaoId: "org-real" }];
    expect(() => validarAlvoSeed(real, esperado, env(staging))).toThrow(/outra organização/);
    expect(() => validarAlvoSeed(real, esperado, env({}))).toThrow(/outra organização/);
  });
  it("recusa organização com o CNPJ fictício e outro nome, com mensagem clara", () => {
    expect(() => validarOrganizacaoDemo({ nome: "Prefeitura Real" }, ORGAO_DEMO, env(staging))).toThrow(/CNPJ fictício.*Prefeitura Real/);
    expect(() => validarOrganizacaoDemo({ nome: ORGAO_DEMO.nome }, ORGAO_DEMO, env(staging))).not.toThrow();
    expect(() => validarOrganizacaoDemo(undefined, ORGAO_DEMO, env(staging))).not.toThrow();
    expect(() => validarOrganizacaoDemo({ nome: "Outra" }, ORGAO_DEMO, env({ NODE_ENV: "development" }))).not.toThrow();
  });
});
