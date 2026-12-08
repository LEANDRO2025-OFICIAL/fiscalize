-- Trilha de auditoria imutável no banco (defesa em profundidade além do REVOKE da 0007) e hash versionado.
-- Aditiva e idempotente. O banco recusa UPDATE/DELETE/TRUNCATE em evento_auditoria para qualquer role, inclusive a dona.

-- v1 = hash antigo (hash anterior + payload + sequência); v2 = JSON canônico com todos os campos (ver hash-cadeia.ts).
ALTER TABLE evento_auditoria ADD COLUMN IF NOT EXISTS versao_hash smallint NOT NULL DEFAULT 1;

CREATE OR REPLACE FUNCTION evento_auditoria_imutavel() RETURNS trigger
LANGUAGE plpgsql AS
$$ BEGIN
  RAISE EXCEPTION 'evento_auditoria é append-only: % proibido', TG_OP USING ERRCODE = 'integrity_constraint_violation';
END $$;

DROP TRIGGER IF EXISTS evento_auditoria_sem_alteracao ON evento_auditoria;
CREATE TRIGGER evento_auditoria_sem_alteracao BEFORE UPDATE OR DELETE ON evento_auditoria
  FOR EACH ROW EXECUTE FUNCTION evento_auditoria_imutavel();

DROP TRIGGER IF EXISTS evento_auditoria_sem_truncate ON evento_auditoria;
CREATE TRIGGER evento_auditoria_sem_truncate BEFORE TRUNCATE ON evento_auditoria
  FOR EACH STATEMENT EXECUTE FUNCTION evento_auditoria_imutavel();
