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

describe("fase preparatória (0019)", () => {
  const m = sqls.find(([f]) => f.startsWith("0019_"))![1];
  it("uma licitação instrui no máximo um processo: índice único parcial", () => {
    expect(m).toMatch(/CREATE UNIQUE INDEX IF NOT EXISTS processos_preparatorios_licitacao_uq\s+ON processos_preparatorios\(orgao_id, licitacao_id\) WHERE licitacao_id IS NOT NULL/);
  });
  it("a chave da licitação não apaga nem solta o processo em silêncio: a exclusão é recusada", () => {
    expect(m).toMatch(/FOREIGN KEY \(orgao_id, licitacao_id\) REFERENCES licitacao\(organizacao_id, id\),/);
    expect(m).not.toMatch(/ON DELETE/i);
  });
  it("revisão do processo, revisão do documento e item da cotação entram de forma idempotente", () => {
    expect(m).toMatch(/ALTER TABLE processos_preparatorios ADD COLUMN IF NOT EXISTS revisao integer NOT NULL DEFAULT 0/);
    expect(m).toMatch(/ALTER TABLE documentos_preparatorios ADD COLUMN IF NOT EXISTS revisao_processo integer NOT NULL DEFAULT 0/);
    expect(m).toMatch(/ALTER TABLE cotacoes_preco ADD COLUMN IF NOT EXISTS item_indice integer NOT NULL DEFAULT 0/);
    expect(m).not.toMatch(/DROP TABLE|TRUNCATE|DELETE\s+FROM/i);
  });
});
