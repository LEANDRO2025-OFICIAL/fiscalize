import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");
const sqls = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().map((f) => [f, readFileSync(join(dir, f), "utf8")] as const);

describe("trilha de auditoria imutável", () => {
  const m = sqls.find(([f]) => f.startsWith("0016_"))![1];
  it("migração cria triggers por linha (UPDATE/DELETE) e por instrução (TRUNCATE) e é idempotente", () => {
    expect(m).toMatch(/BEFORE UPDATE OR DELETE ON evento_auditoria\s+FOR EACH ROW/);
    expect(m).toMatch(/BEFORE TRUNCATE ON evento_auditoria\s+FOR EACH STATEMENT/);
    expect(m).toMatch(/RAISE EXCEPTION/);
    expect(m).toMatch(/DROP TRIGGER IF EXISTS evento_auditoria_sem_alteracao/);
    expect(m).toMatch(/ADD COLUMN IF NOT EXISTS versao_hash/);
  });
  it("nenhuma migração, fora a 0007 (REVOKE), altera/apaga linhas de evento_auditoria", () => {
    for (const [f, s] of sqls) {
      if (f.startsWith("0007_") || f.startsWith("0016_")) continue;
      expect(s, f).not.toMatch(/(UPDATE|DELETE\s+FROM|TRUNCATE(\s+TABLE)?)\s+"?evento_auditoria/i);
    }
  });
});
