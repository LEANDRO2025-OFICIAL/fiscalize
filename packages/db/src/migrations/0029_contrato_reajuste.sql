-- Data-base opcional para contratos existentes e memória de cálculo do reajuste.
ALTER TABLE contrato ADD COLUMN IF NOT EXISTS data_base_orcamento date;

CREATE TABLE IF NOT EXISTS contrato_reajuste (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL REFERENCES organizacao(id),
  contrato_id uuid NOT NULL REFERENCES contrato(id),
  indice text NOT NULL CHECK (indice IN ('IPCA', 'INPC', 'IGP-M', 'INCC-DI')),
  data_base date NOT NULL,
  anualidade date NOT NULL CHECK (anualidade > data_base),
  indice_inicial numeric(20, 8) NOT NULL CHECK (indice_inicial > 0 AND indice_inicial <> 'NaN'::numeric),
  indice_final numeric(20, 8) NOT NULL CHECK (indice_final > 0 AND indice_final <> 'NaN'::numeric),
  percentual numeric(31, 8) NOT NULL CHECK (percentual >= -100 AND percentual <> 'NaN'::numeric),
  valor_anterior_centavos bigint NOT NULL CHECK (valor_anterior_centavos >= 0),
  valor_novo_centavos bigint NOT NULL CHECK (valor_novo_centavos >= 0),
  saldo_anterior_centavos bigint NOT NULL CHECK (saldo_anterior_centavos BETWEEN 0 AND valor_anterior_centavos),
  saldo_novo_centavos bigint NOT NULL CHECK (saldo_novo_centavos BETWEEN 0 AND valor_novo_centavos),
  situacao text NOT NULL DEFAULT 'proposto' CHECK (situacao IN ('proposto', 'apostilado')),
  criado_por uuid NOT NULL REFERENCES usuario(id),
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS contrato_reajuste_calculo_uq ON contrato_reajuste (
  organizacao_id, contrato_id, data_base, anualidade, indice, indice_inicial, indice_final,
  valor_anterior_centavos, saldo_anterior_centavos
);

ALTER TABLE contrato_reajuste ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant ON contrato_reajuste;
CREATE POLICY tenant ON contrato_reajuste
  USING (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)
  WITH CHECK (
    organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM contrato c
      WHERE c.id = contrato_reajuste.contrato_id AND c.organizacao_id = contrato_reajuste.organizacao_id
    )
  );

-- Preserva a memória de cálculo após a reaplicação da concessão geral de privilégios.
REVOKE UPDATE, DELETE ON contrato_reajuste FROM fiscalize_app;
GRANT SELECT, INSERT ON contrato_reajuste TO fiscalize_app;
