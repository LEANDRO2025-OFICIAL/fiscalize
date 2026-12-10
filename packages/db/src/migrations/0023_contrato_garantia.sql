-- Garantia contratual por contrato (caução, título, seguro ou fiança). Aditiva e idempotente: não altera
-- nenhuma tabela existente. Valor em centavos; emissor e número do documento são opcionais.

CREATE TABLE IF NOT EXISTS contrato_garantia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL REFERENCES organizacao(id),
  contrato_id uuid NOT NULL REFERENCES contrato(id),
  modalidade text NOT NULL CHECK (modalidade IN ('caucao_dinheiro','titulo_divida_publica','seguro_garantia','fianca_bancaria')),
  valor_centavos bigint NOT NULL CHECK (valor_centavos > 0),
  emissor text,
  numero_documento text,
  inicio date NOT NULL,
  vencimento date NOT NULL,
  situacao text NOT NULL DEFAULT 'vigente' CHECK (situacao IN ('vigente','liberada','executada')),
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS contrato_garantia_org_idx ON contrato_garantia(organizacao_id);
CREATE INDEX IF NOT EXISTS contrato_garantia_contrato_idx ON contrato_garantia(contrato_id);

-- RLS por órgão
ALTER TABLE contrato_garantia ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant ON contrato_garantia;
CREATE POLICY tenant ON contrato_garantia
  USING (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)
  WITH CHECK (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON contrato_garantia TO fiscalize_app;
