-- Cronograma físico-financeiro. Aditiva e idempotente: não altera nenhuma tabela existente.

CREATE TABLE IF NOT EXISTS contrato_cronograma (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL REFERENCES organizacao(id),
  contrato_id uuid NOT NULL REFERENCES contrato(id),
  competencia char(7) NOT NULL CHECK (competencia ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' AND left(competencia, 4) <> '0000'),
  percentual_fisico_previsto numeric(5,2) NOT NULL CHECK (percentual_fisico_previsto BETWEEN 0 AND 100),
  valor_previsto numeric(18,2) NOT NULL CHECK (valor_previsto >= 0 AND valor_previsto <> 'NaN'::numeric),
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (contrato_id, competencia)
);
CREATE INDEX IF NOT EXISTS contrato_cronograma_org_idx ON contrato_cronograma(organizacao_id);

-- RLS por órgão. O contrato associado também precisa pertencer ao órgão da linha.
ALTER TABLE contrato_cronograma ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant ON contrato_cronograma;
CREATE POLICY tenant ON contrato_cronograma
  USING (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)
  WITH CHECK (
    organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM contrato c
      WHERE c.id = contrato_cronograma.contrato_id AND c.organizacao_id = contrato_cronograma.organizacao_id
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON contrato_cronograma TO fiscalize_app;
