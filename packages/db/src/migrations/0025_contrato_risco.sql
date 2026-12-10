-- Matriz de riscos da execução do contrato. Aditiva e idempotente: não altera nenhuma tabela existente.
-- Probabilidade e impacto de 1 a 5; o nível é calculado no domínio, não gravado.

CREATE TABLE IF NOT EXISTS contrato_risco (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL REFERENCES organizacao(id),
  contrato_id uuid NOT NULL REFERENCES contrato(id),
  descricao text NOT NULL CHECK (length(btrim(descricao)) > 0),
  causa text,
  consequencia text,
  probabilidade smallint NOT NULL CHECK (probabilidade BETWEEN 1 AND 5),
  impacto smallint NOT NULL CHECK (impacto BETWEEN 1 AND 5),
  alocacao text NOT NULL CHECK (alocacao IN ('contratante','contratada','compartilhado')),
  resposta text,
  responsavel text,
  situacao text NOT NULL DEFAULT 'aberto' CHECK (situacao IN ('aberto','mitigado','materializado','encerrado')),
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS contrato_risco_org_idx ON contrato_risco(organizacao_id);
CREATE INDEX IF NOT EXISTS contrato_risco_contrato_idx ON contrato_risco(contrato_id);

-- RLS por órgão
ALTER TABLE contrato_risco ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant ON contrato_risco;
CREATE POLICY tenant ON contrato_risco
  USING (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)
  WITH CHECK (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON contrato_risco TO fiscalize_app;
