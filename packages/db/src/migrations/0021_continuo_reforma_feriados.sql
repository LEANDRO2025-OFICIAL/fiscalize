-- Tira três presunções do ciclo de gestão do contrato. Aditiva e idempotente: contratos já cadastrados
-- ficam com continuo nulo (não informado, vale a presunção por categoria) e reforma falsa.
--   continuo: o serviço ou fornecimento é contínuo? NULL = não informado.
--   reforma_edificio_equipamento: o objeto é reforma de edifício ou de equipamento (limite de aditivos).
--   feriado: feriados do órgão, usados no prazo de defesa da multa.

ALTER TABLE contrato ADD COLUMN IF NOT EXISTS continuo boolean;
ALTER TABLE contrato ADD COLUMN IF NOT EXISTS reforma_edificio_equipamento boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS feriado (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL REFERENCES organizacao(id),
  data date NOT NULL,
  descricao text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organizacao_id, data)
);
CREATE INDEX IF NOT EXISTS feriado_org_idx ON feriado(organizacao_id);

-- RLS por órgão
ALTER TABLE feriado ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant ON feriado;
CREATE POLICY tenant ON feriado
  USING (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)
  WITH CHECK (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON feriado TO fiscalize_app;
