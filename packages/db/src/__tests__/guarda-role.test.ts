import { describe, it, expect } from "vitest";
import { deveChecarRole, problemasDaRole, verificarRoleSegura } from "../guarda-role";

const env = (o: Record<string, string>) => o as unknown as NodeJS.ProcessEnv;
const prod = env({ NODE_ENV: "production" });
const fake = (r: Record<string, unknown>, n: number) => async (q: string) => (q.includes("pg_roles") ? [r] : [{ n }]);

describe("guarda de role em produção", () => {
  it("só checa em produção, fora do build e sem opt-out de manutenção", () => {
    expect(deveChecarRole(prod)).toBe(true);
    expect(deveChecarRole(env({ NODE_ENV: "development" }))).toBe(false);
    expect(deveChecarRole(env({ NODE_ENV: "production", NEXT_PHASE: "phase-production-build" }))).toBe(false);
    expect(deveChecarRole(env({ NODE_ENV: "production", FISCALIZE_CONEXAO_DONA: "1" }))).toBe(false);
  });
  it("recusa superuser, BYPASSRLS e dona de tabela", async () => {
    await expect(verificarRoleSegura(fake({ usuario: "postgres", bypass: false, superuser: true }, 0), prod)).rejects.toThrow(/superuser/);
    await expect(verificarRoleSegura(fake({ usuario: "x", bypass: true, superuser: false }, 0), prod)).rejects.toThrow(/BYPASSRLS/);
    await expect(verificarRoleSegura(fake({ usuario: "neondb_owner", bypass: false, superuser: false }, 12), prod)).rejects.toThrow(/dona de 12/);
  });
  it("aceita role de app limitada e não consulta fora de produção", async () => {
    await expect(verificarRoleSegura(fake({ usuario: "fiscalize_app", bypass: false, superuser: false }, 0), prod)).resolves.toBeUndefined();
    await expect(verificarRoleSegura(fake({ usuario: "postgres", bypass: true, superuser: true }, 9), env({ NODE_ENV: "test" }))).resolves.toBeUndefined();
  });
  it("falha fechado se a role não for identificada", async () => {
    await expect(verificarRoleSegura(async () => [], prod)).rejects.toThrow();
  });
  it("problemasDaRole vazio para role segura", () => {
    expect(problemasDaRole({ usuario: "a", superuser: false, bypassRls: false, tabelasDonas: 0 })).toEqual([]);
  });
});
