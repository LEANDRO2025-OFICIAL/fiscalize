-- Fotos do diário reaproveitam o armazenamento e a RLS de evidencia.
ALTER TABLE evidencia
  ADD COLUMN IF NOT EXISTS diario_obra_id uuid REFERENCES diario_obra(id),
  ADD COLUMN IF NOT EXISTS diario_complemento_id uuid REFERENCES diario_obra_complemento(id),
  ADD COLUMN IF NOT EXISTS diario_foto_posicao smallint;

CREATE UNIQUE INDEX IF NOT EXISTS evidencia_diario_foto_posicao_idx
  ON evidencia(diario_obra_id, diario_foto_posicao);

CREATE OR REPLACE FUNCTION proteger_foto_diario() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  criado timestamptz;
BEGIN
  IF TG_OP <> 'INSERT' AND OLD.diario_obra_id IS NOT NULL THEN
    RAISE EXCEPTION 'Foto do diário é somente para inclusão' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  IF NEW.diario_obra_id IS NULL THEN
    IF NEW.diario_complemento_id IS NOT NULL OR NEW.diario_foto_posicao IS NOT NULL THEN
      RAISE EXCEPTION 'Foto sem registro do diário' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP <> 'INSERT' OR NEW.tipo <> 'foto' OR NEW.mime IS NULL
    OR NEW.mime NOT IN ('image/jpeg', 'image/png', 'image/webp')
    OR NEW.ocorrencia_id IS NOT NULL OR NEW.diario_foto_posicao IS NULL
    OR NEW.diario_foto_posicao NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'Vínculo de foto do diário inválido' USING ERRCODE = '23514';
  END IF;

  SELECT d.criado_em INTO criado FROM diario_obra d
    JOIN contrato c ON c.id = d.contrato_id AND c.organizacao_id = d.organizacao_id
    WHERE d.id = NEW.diario_obra_id AND d.organizacao_id = NEW.organizacao_id
      AND d.contrato_id = NEW.contrato_id AND c.categoria = 'engenharia';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Registro do diário incompatível' USING ERRCODE = '23514';
  END IF;
  IF NEW.diario_complemento_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM diario_obra_complemento dc
      WHERE dc.id = NEW.diario_complemento_id AND dc.diario_id = NEW.diario_obra_id
        AND dc.organizacao_id = NEW.organizacao_id
    ) THEN
      RAISE EXCEPTION 'Complemento do diário incompatível' USING ERRCODE = '23514';
    END IF;
  ELSIF clock_timestamp() >= criado + interval '48 hours' THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS evidencia_proteger_foto_diario ON evidencia;
CREATE TRIGGER evidencia_proteger_foto_diario BEFORE INSERT OR UPDATE OR DELETE ON evidencia
  FOR EACH ROW EXECUTE FUNCTION proteger_foto_diario();
