-- Equipe de fiscalização do contrato (gestor, fiscais e suplentes). Aditiva e idempotente: não toca em
-- contrato.fiscal_id nem em designacao. Cada linha é uma pessoa em uma função; usuario_id é opcional
-- (a pessoa pode não ter acesso ao sistema), por isso o nome fica gravado na própria linha.

CREATE TABLE IF NOT EXISTS contrato_equipe (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL REFERENCES organizacao(id),
  contrato_id uuid NOT NULL REFERENCES contrato(id),
  funcao text NOT NULL CHECK (funcao IN ('gestor','gestor_suplente','fiscal_tecnico','fiscal_tecnico_suplente','fiscal_administrativo','fiscal_administrativo_suplente')),
  usuario_id uuid REFERENCES usuario(id),
  nome text NOT NULL,
  matricula text,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS contrato_equipe_org_idx ON contrato_equipe(organizacao_id);
CREATE INDEX IF NOT EXISTS contrato_equipe_contrato_idx ON contrato_equipe(contrato_id);

-- RLS por órgão
ALTER TABLE contrato_equipe ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant ON contrato_equipe;
CREATE POLICY tenant ON contrato_equipe
  USING (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)
  WITH CHECK (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON contrato_equipe TO fiscalize_app;
