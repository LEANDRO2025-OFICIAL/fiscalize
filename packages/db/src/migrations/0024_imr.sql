-- Instrumento de Medição de Resultado (IMR). Aditiva e idempotente: não altera nenhuma tabela existente.
-- contrato_indicador: indicadores do contrato, com peso e faixas de desempenho (lista ordenada de
-- {ate_percentual_atendido, fator}). medicao_indicador: apuração do indicador em cada medição.
-- O sistema só sugere glosa a partir do fator; não altera o valor da medição.

CREATE TABLE IF NOT EXISTS contrato_indicador (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL REFERENCES organizacao(id),
  contrato_id uuid NOT NULL REFERENCES contrato(id),
  nome text NOT NULL CHECK (length(btrim(nome)) > 0),
  descricao text,
  meta text NOT NULL,
  peso numeric(10,2) NOT NULL CHECK (peso > 0),
  faixas jsonb NOT NULL CHECK (jsonb_typeof(faixas) = 'array' AND jsonb_array_length(faixas) > 0),
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS contrato_indicador_org_idx ON contrato_indicador(organizacao_id);
CREATE INDEX IF NOT EXISTS contrato_indicador_contrato_idx ON contrato_indicador(contrato_id);

CREATE TABLE IF NOT EXISTS medicao_indicador (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL REFERENCES organizacao(id),
  medicao_id uuid NOT NULL REFERENCES medicao(id),
  indicador_id uuid NOT NULL REFERENCES contrato_indicador(id),
  percentual_atendido numeric(5,2) NOT NULL CHECK (percentual_atendido >= 0 AND percentual_atendido <= 100),
  observacao text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT medicao_indicador_unico UNIQUE (medicao_id, indicador_id)
);
CREATE INDEX IF NOT EXISTS medicao_indicador_org_idx ON medicao_indicador(organizacao_id);
CREATE INDEX IF NOT EXISTS medicao_indicador_medicao_idx ON medicao_indicador(medicao_id);

-- RLS por órgão
ALTER TABLE contrato_indicador ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant ON contrato_indicador;
CREATE POLICY tenant ON contrato_indicador
  USING (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)
  WITH CHECK (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid);

ALTER TABLE medicao_indicador ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant ON medicao_indicador;
CREATE POLICY tenant ON medicao_indicador
  USING (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)
  WITH CHECK (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON contrato_indicador TO fiscalize_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON medicao_indicador TO fiscalize_app;
