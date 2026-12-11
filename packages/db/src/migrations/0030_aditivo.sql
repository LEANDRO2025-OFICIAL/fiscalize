-- Mantém o histórico na tabela aditivo. Situação nula identifica registros anteriores.
ALTER TYPE aditivo_tipo ADD VALUE IF NOT EXISTS 'prazo';
ALTER TYPE aditivo_tipo ADD VALUE IF NOT EXISTS 'valor';
ALTER TYPE aditivo_tipo ADD VALUE IF NOT EXISTS 'prazo_e_valor';
ALTER TYPE aditivo_tipo ADD VALUE IF NOT EXISTS 'qualitativo';

ALTER TABLE aditivo
  ALTER COLUMN data_assinatura DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS situacao text,
  ADD COLUMN IF NOT EXISTS proposta_id uuid,
  ADD COLUMN IF NOT EXISTS acrescimo_centavos bigint,
  ADD COLUMN IF NOT EXISTS supressao_centavos bigint;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'aditivo'::regclass AND conname = 'aditivo_termo_chk') THEN
    ALTER TABLE aditivo ADD CONSTRAINT aditivo_termo_chk CHECK (
      (situacao IS NULL AND tipo::text NOT IN ('prazo', 'valor', 'prazo_e_valor', 'qualitativo')
        AND data_assinatura IS NOT NULL AND proposta_id IS NULL AND acrescimo_centavos IS NULL AND supressao_centavos IS NULL)
      OR
      (situacao IS NOT NULL AND situacao IN ('proposto', 'formalizado')
        AND tipo::text IN ('prazo', 'valor', 'prazo_e_valor', 'qualitativo')
        AND numero > 0 AND criado_por_id IS NOT NULL AND length(btrim(objeto)) BETWEEN 1 AND 4000
        AND (data_assinatura IS NOT NULL) = (situacao = 'formalizado')
        AND (proposta_id IS NULL OR (situacao = 'formalizado' AND proposta_id <> id))
        AND acrescimo_centavos IS NOT NULL AND acrescimo_centavos BETWEEN 0 AND 100000000000000
        AND supressao_centavos IS NOT NULL AND supressao_centavos BETWEEN 0 AND 100000000000000
        AND (tipo::text <> 'prazo' OR (acrescimo_centavos = 0 AND supressao_centavos = 0))
        AND (tipo::text NOT IN ('valor', 'prazo_e_valor') OR acrescimo_centavos + supressao_centavos > 0)
        AND (tipo::text = 'qualitativo' OR (vigencia_fim IS NOT NULL) = (tipo::text IN ('prazo', 'prazo_e_valor')))
      )
    );
  END IF;
END $$;

-- A unicidade dos novos termos não depende de corrigir eventuais duplicatas no histórico.
CREATE UNIQUE INDEX IF NOT EXISTS aditivo_termo_numero_uq ON aditivo (contrato_id, numero) WHERE situacao IS NOT NULL AND proposta_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS aditivo_formalizacao_uq ON aditivo (proposta_id);
CREATE UNIQUE INDEX IF NOT EXISTS aditivo_vinculo_uq ON aditivo (organizacao_id, contrato_id, numero, id);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'aditivo'::regclass AND conname = 'aditivo_proposta_fk') THEN
    ALTER TABLE aditivo ADD CONSTRAINT aditivo_proposta_fk FOREIGN KEY (organizacao_id, contrato_id, numero, proposta_id)
      REFERENCES aditivo (organizacao_id, contrato_id, numero, id);
  END IF;
END $$;

ALTER TABLE aditivo ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant ON aditivo;
CREATE POLICY tenant ON aditivo
  USING (
    organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM contrato c WHERE c.id = aditivo.contrato_id AND c.organizacao_id = aditivo.organizacao_id)
  )
  WITH CHECK (
    organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM contrato c WHERE c.id = aditivo.contrato_id AND c.organizacao_id = aditivo.organizacao_id)
  );

REVOKE UPDATE, DELETE ON aditivo FROM fiscalize_app;
GRANT SELECT, INSERT ON aditivo TO fiscalize_app;
