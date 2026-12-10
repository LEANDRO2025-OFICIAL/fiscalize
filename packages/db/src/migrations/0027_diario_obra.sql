-- Diário de obra. Aditiva e idempotente: não altera nenhuma tabela existente.

CREATE TABLE IF NOT EXISTS diario_obra (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL REFERENCES organizacao(id),
  contrato_id uuid NOT NULL REFERENCES contrato(id),
  data date NOT NULL,
  clima text NOT NULL CHECK (clima IN ('bom', 'chuva_leve', 'chuva_forte', 'impraticavel')),
  efetivo_proprio integer NOT NULL CHECK (efetivo_proprio >= 0),
  efetivo_terceiros integer NOT NULL CHECK (efetivo_terceiros >= 0),
  servicos_executados text NOT NULL,
  ocorrencias text,
  equipamentos text,
  autor_id uuid NOT NULL REFERENCES usuario(id),
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (contrato_id, data)
);
CREATE INDEX IF NOT EXISTS diario_obra_org_idx ON diario_obra(organizacao_id);

CREATE TABLE IF NOT EXISTS diario_obra_complemento (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL REFERENCES organizacao(id),
  diario_id uuid NOT NULL REFERENCES diario_obra(id),
  texto text NOT NULL,
  autor_id uuid NOT NULL REFERENCES usuario(id),
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS diario_obra_complemento_org_diario_idx ON diario_obra_complemento(organizacao_id, diario_id);

ALTER TABLE diario_obra ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant ON diario_obra;
CREATE POLICY tenant ON diario_obra
  USING (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)
  WITH CHECK (
    organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM contrato c
      WHERE c.id = diario_obra.contrato_id AND c.organizacao_id = diario_obra.organizacao_id
        AND c.categoria = 'engenharia'
    )
  );

ALTER TABLE diario_obra_complemento ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant ON diario_obra_complemento;
CREATE POLICY tenant ON diario_obra_complemento
  USING (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)
  WITH CHECK (
    organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM diario_obra d JOIN contrato c ON c.id = d.contrato_id
      WHERE d.id = diario_obra_complemento.diario_id AND d.organizacao_id = diario_obra_complemento.organizacao_id
        AND c.organizacao_id = d.organizacao_id AND c.categoria = 'engenharia'
    )
  );

CREATE OR REPLACE FUNCTION respeitar_prazo_diario_obra() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.criado_em := clock_timestamp();
    RETURN NEW;
  END IF;
  IF clock_timestamp() >= OLD.criado_em + interval '48 hours' THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS diario_obra_prazo ON diario_obra;
CREATE TRIGGER diario_obra_prazo BEFORE INSERT OR UPDATE ON diario_obra
  FOR EACH ROW EXECUTE FUNCTION respeitar_prazo_diario_obra();

GRANT SELECT, INSERT ON diario_obra, diario_obra_complemento TO fiscalize_app;
GRANT UPDATE (clima, efetivo_proprio, efetivo_terceiros, servicos_executados, ocorrencias, equipamentos)
  ON diario_obra TO fiscalize_app;
