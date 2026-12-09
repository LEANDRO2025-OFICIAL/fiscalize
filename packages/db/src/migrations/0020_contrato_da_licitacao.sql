-- Elo Contratação → Fiscalização: o contrato passa a apontar para a licitação que o originou e para o
-- processo da fase preparatória que instruiu essa licitação. Aditiva e idempotente: as duas colunas são
-- opcionais e nascem nulas, então os contratos já cadastrados (manuais ou importados do PNCP) não mudam.

ALTER TABLE contrato ADD COLUMN IF NOT EXISTS licitacao_id uuid;
ALTER TABLE contrato ADD COLUMN IF NOT EXISTS processo_preparatorio_id uuid;

-- Chaves estrangeiras compostas por órgão, como na 0019: o vínculo nunca cruza órgãos. Os alvos
-- (licitacao_org_id_uq e a unicidade (orgao_id, id) de processos_preparatorios) vêm da 0019.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contrato_licitacao_fk' AND conrelid = 'contrato'::regclass) THEN
    ALTER TABLE contrato ADD CONSTRAINT contrato_licitacao_fk
      FOREIGN KEY (organizacao_id, licitacao_id) REFERENCES licitacao(organizacao_id, id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contrato_processo_preparatorio_fk' AND conrelid = 'contrato'::regclass) THEN
    ALTER TABLE contrato ADD CONSTRAINT contrato_processo_preparatorio_fk
      FOREIGN KEY (organizacao_id, processo_preparatorio_id) REFERENCES processos_preparatorios(orgao_id, id);
  END IF;
  -- O processo chega ao contrato pela licitação que ele instruiu: sem licitação não há processo a apontar.
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contrato_processo_exige_licitacao_check' AND conrelid = 'contrato'::regclass) THEN
    ALTER TABLE contrato ADD CONSTRAINT contrato_processo_exige_licitacao_check
      CHECK (processo_preparatorio_id IS NULL OR licitacao_id IS NOT NULL);
  END IF;
END $$;

-- Uma licitação gera no máximo um contrato vinculado. A unicidade é por licitação, e não por item ou
-- lote, porque o cadastro de licitação e de lances não tem item nem lote: não existe coluna que
-- distinga dois contratos da mesma licitação. Quando o modelo ganhar lote, ele entra neste índice.
-- Parcial: contratos sem licitação (todos os anteriores a esta migração) ficam fora da regra.
CREATE UNIQUE INDEX IF NOT EXISTS contrato_licitacao_uq
  ON contrato(organizacao_id, licitacao_id) WHERE licitacao_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS contrato_processo_preparatorio_idx
  ON contrato(organizacao_id, processo_preparatorio_id) WHERE processo_preparatorio_id IS NOT NULL;
