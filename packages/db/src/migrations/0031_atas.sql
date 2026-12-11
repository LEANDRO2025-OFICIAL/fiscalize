CREATE TABLE IF NOT EXISTS ata_registro_preco (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL REFERENCES organizacao(id),
  numero text NOT NULL,
  ano integer NOT NULL CHECK (ano BETWEEN 1 AND 9999),
  objeto text NOT NULL,
  fornecedor_nome text NOT NULL,
  fornecedor_cnpj text NOT NULL CHECK (fornecedor_cnpj ~ '^[0-9]{14}$'),
  data_assinatura date NOT NULL,
  vigencia_fim date NOT NULL CHECK (vigencia_fim >= data_assinatura),
  prorrogada_ate date CHECK (prorrogada_ate > vigencia_fim),
  situacao text NOT NULL DEFAULT 'ativa' CHECK (situacao IN ('ativa', 'cancelada')),
  criado_por uuid NOT NULL REFERENCES usuario(id),
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organizacao_id, ano, numero)
);

CREATE TABLE IF NOT EXISTS ata_item (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ata_id uuid NOT NULL REFERENCES ata_registro_preco(id),
  numero_item integer NOT NULL CHECK (numero_item > 0),
  descricao text NOT NULL,
  unidade text NOT NULL,
  quantidade_registrada numeric(18, 4) NOT NULL CHECK (quantidade_registrada > 0 AND quantidade_registrada <> 'NaN'::numeric),
  valor_unitario_centavos bigint NOT NULL CHECK (valor_unitario_centavos >= 0),
  quantidade_consumida numeric(18, 4) NOT NULL DEFAULT 0 CHECK (quantidade_consumida BETWEEN 0 AND quantidade_registrada),
  data_ultrapassagem date,
  UNIQUE (ata_id, numero_item)
);

CREATE TABLE IF NOT EXISTS ata_consumo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ata_item_id uuid NOT NULL REFERENCES ata_item(id),
  quantidade numeric(18, 4) NOT NULL CHECK (quantidade > 0 AND quantidade <> 'NaN'::numeric),
  data date NOT NULL,
  contrato_id uuid REFERENCES contrato(id),
  documento text NOT NULL CHECK (btrim(documento) <> ''),
  criado_por uuid NOT NULL REFERENCES usuario(id),
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ata_consumo_item_idx ON ata_consumo (ata_item_id, data);

ALTER TABLE ata_registro_preco ENABLE ROW LEVEL SECURITY;
ALTER TABLE ata_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE ata_consumo ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant ON ata_registro_preco;
CREATE POLICY tenant ON ata_registro_preco
  USING (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)
  WITH CHECK (
    organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM usuario u WHERE u.id = criado_por AND u.organizacao_id = ata_registro_preco.organizacao_id)
  );

DROP POLICY IF EXISTS tenant ON ata_item;
CREATE POLICY tenant ON ata_item
  USING (EXISTS (
    SELECT 1 FROM ata_registro_preco a WHERE a.id = ata_item.ata_id
      AND a.organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
  ));

DROP POLICY IF EXISTS tenant ON ata_consumo;
CREATE POLICY tenant ON ata_consumo
  USING (EXISTS (
    SELECT 1 FROM ata_item i JOIN ata_registro_preco a ON a.id = i.ata_id
    WHERE i.id = ata_consumo.ata_item_id AND a.organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM ata_item i JOIN ata_registro_preco a ON a.id = i.ata_id
    WHERE i.id = ata_consumo.ata_item_id AND a.organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
      AND EXISTS (SELECT 1 FROM usuario u WHERE u.id = ata_consumo.criado_por AND u.organizacao_id = a.organizacao_id)
      AND (ata_consumo.contrato_id IS NULL OR EXISTS (
        SELECT 1 FROM contrato c WHERE c.id = ata_consumo.contrato_id AND c.organizacao_id = a.organizacao_id
      ))
  ));

-- UPDATE bloqueia a linha do item e reavalia o saldo após uma gravação concorrente.
-- AFTER INSERT só debita consumos efetivamente inseridos, inclusive com ON CONFLICT.
CREATE OR REPLACE FUNCTION public.debitar_saldo_ata() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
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
    AND NEW.data BETWEEN a.data_assinatura AND coalesce(a.prorrogada_ate, a.vigencia_fim)
    AND NEW.quantidade <= i.quantidade_registrada - i.quantidade_consumida;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Consumo fora da vigência, ata cancelada ou saldo insuficiente.'
      USING ERRCODE = '23514', CONSTRAINT = 'ata_consumo_saldo';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.debitar_saldo_ata() FROM PUBLIC, fiscalize_app;

DROP TRIGGER IF EXISTS ata_consumo_debitar ON ata_consumo;
CREATE TRIGGER ata_consumo_debitar AFTER INSERT ON ata_consumo
FOR EACH ROW EXECUTE FUNCTION public.debitar_saldo_ata();

REVOKE UPDATE, DELETE, TRUNCATE ON ata_registro_preco, ata_item, ata_consumo FROM fiscalize_app;
REVOKE INSERT ON ata_item FROM fiscalize_app;
GRANT SELECT, INSERT ON ata_registro_preco, ata_consumo TO fiscalize_app;
GRANT SELECT ON ata_item TO fiscalize_app;
GRANT INSERT (ata_id, numero_item, descricao, unidade, quantidade_registrada, valor_unitario_centavos)
  ON ata_item TO fiscalize_app;
