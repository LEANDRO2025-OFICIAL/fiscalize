ALTER TABLE contrato ADD COLUMN IF NOT EXISTS fonte_recurso text;

CREATE TABLE IF NOT EXISTS pagamento_ordem (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL REFERENCES organizacao(id),
  contrato_id uuid NOT NULL REFERENCES contrato(id),
  medicao_id uuid NOT NULL UNIQUE REFERENCES medicao(id),
  fonte_recurso text CHECK (fonte_recurso IS NULL OR char_length(btrim(fonte_recurso)) BETWEEN 1 AND 120),
  categoria text NOT NULL CHECK (categoria IN ('bens', 'locacao', 'servico', 'obra')),
  nota_fiscal text NOT NULL CHECK (char_length(btrim(nota_fiscal)) BETWEEN 1 AND 120),
  exigivel_em timestamptz NOT NULL,
  pago_em timestamptz CHECK (pago_em >= exigivel_em),
  quebra_ordem boolean NOT NULL DEFAULT false,
  justificativa_quebra text,
  criado_por uuid NOT NULL REFERENCES usuario(id),
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pagamento_ordem_justificativa CHECK (
    CASE WHEN quebra_ordem THEN pago_em IS NOT NULL AND justificativa_quebra IS NOT NULL
      AND char_length(regexp_replace(justificativa_quebra, '^[[:space:]]+|[[:space:]]+$', '', 'g')) BETWEEN 30 AND 2000
    ELSE justificativa_quebra IS NULL END
  )
);
CREATE INDEX IF NOT EXISTS pagamento_ordem_fila_idx ON pagamento_ordem (organizacao_id, fonte_recurso, categoria, exigivel_em, id);
ALTER TABLE pagamento_ordem ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant ON pagamento_ordem;
CREATE POLICY tenant ON pagamento_ordem
  USING (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)
  WITH CHECK (
    organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM contrato c WHERE c.id = pagamento_ordem.contrato_id AND c.organizacao_id = pagamento_ordem.organizacao_id)
    AND EXISTS (SELECT 1 FROM medicao m WHERE m.id = pagamento_ordem.medicao_id AND m.contrato_id = pagamento_ordem.contrato_id
      AND m.organizacao_id = pagamento_ordem.organizacao_id AND m.situacao = 'aprovada')
    AND EXISTS (SELECT 1 FROM usuario u WHERE u.id = pagamento_ordem.criado_por AND u.organizacao_id = pagamento_ordem.organizacao_id)
  );
REVOKE UPDATE, DELETE, TRUNCATE ON pagamento_ordem FROM fiscalize_app;
GRANT SELECT, INSERT ON pagamento_ordem TO fiscalize_app;
GRANT UPDATE (pago_em, quebra_ordem, justificativa_quebra) ON pagamento_ordem TO fiscalize_app;

CREATE TABLE IF NOT EXISTS ata_evento (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL REFERENCES organizacao(id),
  ata_id uuid NOT NULL REFERENCES ata_registro_preco(id),
  tipo text NOT NULL CHECK (tipo IN ('prorrogacao', 'cancelamento')),
  prorrogada_ate date,
  motivo text NOT NULL CHECK (char_length(regexp_replace(motivo, '^[[:space:]]+|[[:space:]]+$', '', 'g')) BETWEEN 1 AND 2000),
  criado_por uuid NOT NULL REFERENCES usuario(id),
  criado_em timestamptz NOT NULL DEFAULT now(),
  CHECK ((tipo = 'prorrogacao') = (prorrogada_ate IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS ata_evento_ata_idx ON ata_evento (organizacao_id, ata_id);
ALTER TABLE ata_evento ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant ON ata_evento;
CREATE POLICY tenant ON ata_evento
  USING (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)
  WITH CHECK (
    organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM ata_registro_preco a WHERE a.id = ata_evento.ata_id AND a.organizacao_id = ata_evento.organizacao_id)
    AND EXISTS (SELECT 1 FROM usuario u WHERE u.id = ata_evento.criado_por AND u.organizacao_id = ata_evento.organizacao_id)
  );
REVOKE UPDATE, DELETE, TRUNCATE ON ata_evento FROM fiscalize_app;
GRANT SELECT, INSERT ON ata_evento TO fiscalize_app;

-- O evento e o débito usam a mesma trava da ata antes de ler a vigência efetiva.
CREATE OR REPLACE FUNCTION public.validar_ata_evento() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(3201, hashtext(NEW.ata_id::text));
  IF NOT EXISTS (
    SELECT 1 FROM public.ata_registro_preco a
    WHERE a.id = NEW.ata_id AND a.organizacao_id = NEW.organizacao_id AND a.situacao = 'ativa'
      AND NOT EXISTS (SELECT 1 FROM public.ata_evento e WHERE e.ata_id = a.id AND e.organizacao_id = a.organizacao_id AND e.tipo = 'cancelamento')
      AND (NEW.tipo = 'cancelamento' OR NEW.prorrogada_ate > greatest(a.vigencia_fim, a.prorrogada_ate,
        (SELECT max(e.prorrogada_ate) FROM public.ata_evento e WHERE e.ata_id = a.id AND e.organizacao_id = a.organizacao_id)))
  ) THEN
    RAISE EXCEPTION 'Ata indisponível ou data de prorrogação inválida.'
      USING ERRCODE = '23514', CONSTRAINT = 'ata_evento_vigencia';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS ata_evento_validar ON ata_evento;
CREATE TRIGGER ata_evento_validar BEFORE INSERT ON ata_evento
FOR EACH ROW EXECUTE FUNCTION public.validar_ata_evento();

CREATE OR REPLACE FUNCTION public.debitar_saldo_ata() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  registro_id uuid;
BEGIN
  SELECT ata_id INTO registro_id FROM public.ata_item WHERE id = NEW.ata_item_id;
  PERFORM pg_advisory_xact_lock(3201, hashtext(registro_id::text));
  UPDATE public.ata_item AS i
  SET quantidade_consumida = i.quantidade_consumida + NEW.quantidade,
      data_ultrapassagem = CASE
        WHEN i.quantidade_consumida + NEW.quantidade > i.quantidade_registrada * 0.8
        THEN coalesce(i.data_ultrapassagem, (statement_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date)
        ELSE i.data_ultrapassagem
      END
  FROM public.ata_registro_preco AS a
  WHERE i.id = NEW.ata_item_id AND a.id = i.ata_id
    AND a.organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
    AND a.situacao = 'ativa'
    AND NOT EXISTS (SELECT 1 FROM public.ata_evento e WHERE e.ata_id = a.id AND e.organizacao_id = a.organizacao_id AND e.tipo = 'cancelamento')
    AND NEW.data BETWEEN a.data_assinatura AND greatest(a.vigencia_fim, a.prorrogada_ate,
      (SELECT max(e.prorrogada_ate) FROM public.ata_evento e WHERE e.ata_id = a.id AND e.organizacao_id = a.organizacao_id))
    AND NEW.quantidade <= i.quantidade_registrada - i.quantidade_consumida;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Consumo fora da vigência, ata cancelada ou saldo insuficiente.'
      USING ERRCODE = '23514', CONSTRAINT = 'ata_consumo_saldo';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.debitar_saldo_ata() FROM PUBLIC, fiscalize_app;
