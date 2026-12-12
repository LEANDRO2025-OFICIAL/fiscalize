ALTER TABLE public.organizacao ADD COLUMN IF NOT EXISTS slug_publico text;
CREATE UNIQUE INDEX IF NOT EXISTS organizacao_slug_publico_uq ON public.organizacao (slug_publico);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.organizacao'::regclass AND conname = 'organizacao_slug_publico_chk') THEN
    ALTER TABLE public.organizacao ADD CONSTRAINT organizacao_slug_publico_chk CHECK (
      slug_publico IS NULL OR (tipo = 'orgao' AND slug_publico ~ '^[a-z0-9-]{3,40}$' AND slug_publico <> 'demonstracao')
    );
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.travar_pagamento_registrado() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF OLD.pago_em IS NOT NULL AND
    ROW(NEW.pago_em, NEW.quebra_ordem, NEW.justificativa_quebra)
    IS DISTINCT FROM ROW(OLD.pago_em, OLD.quebra_ordem, OLD.justificativa_quebra) THEN
    RAISE EXCEPTION 'Pagamento registrado não pode ser alterado.'
      USING ERRCODE = '23514', CONSTRAINT = 'pagamento_ordem_registrado';
  END IF;
  RETURN NEW;
END;
$$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.pagamento_ordem'::regclass AND tgname = 'pagamento_ordem_travar_registrado') THEN
    CREATE TRIGGER pagamento_ordem_travar_registrado BEFORE UPDATE ON public.pagamento_ordem
      FOR EACH ROW EXECUTE FUNCTION public.travar_pagamento_registrado();
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.travar_pagamento_registrado() FROM PUBLIC, fiscalize_app;

-- Suprime CPF, e-mail e texto livre que contenha nomes de usuários do órgão.
CREATE OR REPLACE FUNCTION public.transparencia_texto(p_texto text, p_org uuid) RETURNS text
LANGUAGE sql STABLE STRICT SET search_path = pg_catalog, pg_temp AS $$
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM public.usuario u WHERE u.organizacao_id = p_org AND char_length(btrim(u.nome)) >= 3
      AND strpos(
        ' ' || regexp_replace(lower(p_texto), '[^[:alnum:]]+', ' ', 'g') || ' ',
        ' ' || btrim(regexp_replace(lower(u.nome), '[^[:alnum:]]+', ' ', 'g')) || ' '
      ) > 0
  ) THEN '[dado suprimido]' ELSE regexp_replace(
    regexp_replace(p_texto, '[[:alnum:]_.%+!#$&''*/=?^~{|}-]+@[[:alnum:]]([[:alnum:].-]*[[:alnum:]])?', '[dado suprimido]', 'g'),
    '(?<![0-9])[0-9]{3}[. ]?[0-9]{3}[. ]?[0-9]{3}[- ]?[0-9]{2}(?![0-9])', '[dado suprimido]', 'g') END
$$;
REVOKE ALL ON FUNCTION public.transparencia_texto(text, uuid) FROM PUBLIC, fiscalize_app;

CREATE OR REPLACE FUNCTION public.transparencia_orgao(p_slug text)
RETURNS TABLE (nome text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT public.transparencia_texto(o.nome, o.id)
  FROM public.organizacao o WHERE o.slug_publico = p_slug AND o.tipo = 'orgao'
$$;

CREATE OR REPLACE FUNCTION public.transparencia_contratos(p_slug text)
RETURNS TABLE (numero text, objeto text, fornecedor text, cnpj text, valor_global numeric,
  vigencia_inicio date, vigencia_fim date, situacao text, aditivos jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT public.transparencia_texto(c.numero, o.id), public.transparencia_texto(c.objeto, o.id),
    CASE WHEN doc.cnpj ~ '^[0-9]{14}$' THEN public.transparencia_texto(c.fornecedor_nome, o.id) END,
    CASE WHEN doc.cnpj ~ '^[0-9]{14}$' THEN doc.cnpj END,
    c.valor_global, c.data_assinatura, coalesce(termos.vigencia_fim, c.data_fim), c.situacao::text,
    coalesce(termos.aditivos, '[]'::jsonb)
  FROM public.organizacao o
  JOIN public.contrato c ON c.organizacao_id = o.id
  CROSS JOIN LATERAL (SELECT translate(c.fornecedor_cnpj, './- ', '') AS cnpj) doc
  CROSS JOIN LATERAL (
    SELECT jsonb_agg(jsonb_build_object(
      'numero', a.numero, 'tipo', a.tipo, 'assinatura', coalesce(a.data_assinatura, a.data_publicacao),
      'vigenciaFim', a.vigencia_fim, 'acrescimo', a.acrescimo_centavos::text,
      'supressao', a.supressao_centavos::text, 'valor', CASE WHEN a.situacao IS NULL THEN a.valor::text END
    ) ORDER BY a.numero, a.data_assinatura, a.id) AS aditivos,
      (array_agg(a.vigencia_fim ORDER BY coalesce(a.data_assinatura, a.data_publicacao) DESC, a.numero DESC, a.criado_em, a.id)
        FILTER (WHERE a.vigencia_fim IS NOT NULL))[1] AS vigencia_fim
    FROM public.aditivo a
    WHERE a.contrato_id = c.id AND a.organizacao_id = o.id
      AND (a.situacao = 'formalizado' OR (a.situacao IS NULL AND a.data_publicacao IS NOT NULL))
  ) termos
  WHERE o.slug_publico = p_slug AND o.tipo = 'orgao'
  ORDER BY c.numero, c.id
$$;

CREATE OR REPLACE FUNCTION public.transparencia_atas(p_slug text)
RETURNS TABLE (numero text, ano int, objeto text, fornecedor text, vigencia_inicio date,
  vigencia_fim date, valor_registrado numeric, valor_utilizado numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT public.transparencia_texto(a.numero, o.id), a.ano, public.transparencia_texto(a.objeto, o.id),
    CASE WHEN a.fornecedor_cnpj ~ '^[0-9]{14}$' THEN public.transparencia_texto(a.fornecedor_nome, o.id) END,
    a.data_assinatura,
    least(greatest(a.vigencia_fim, a.prorrogada_ate, eventos.prorrogada_ate), eventos.cancelada_em),
    coalesce(itens.registrado, 0), coalesce(itens.utilizado, 0)
  FROM public.organizacao o
  JOIN public.ata_registro_preco a ON a.organizacao_id = o.id
  CROSS JOIN LATERAL (
    SELECT max(e.prorrogada_ate) FILTER (WHERE e.tipo = 'prorrogacao') AS prorrogada_ate,
      min((e.criado_em AT TIME ZONE 'America/Sao_Paulo')::date) FILTER (WHERE e.tipo = 'cancelamento') AS cancelada_em
    FROM public.ata_evento e WHERE e.ata_id = a.id AND e.organizacao_id = o.id
  ) eventos
  CROSS JOIN LATERAL (
    SELECT round(sum(round(i.quantidade_registrada * i.valor_unitario_centavos)) / 100, 2) AS registrado,
      round(sum(round(i.quantidade_consumida * i.valor_unitario_centavos)) / 100, 2) AS utilizado
    FROM public.ata_item i WHERE i.ata_id = a.id
  ) itens
  WHERE o.slug_publico = p_slug AND o.tipo = 'orgao'
  ORDER BY a.ano DESC, a.numero, a.id
$$;

CREATE OR REPLACE FUNCTION public.transparencia_pagamentos(p_slug text)
RETURNS TABLE (posicao bigint, contrato text, valor_liquido numeric, exigivel_em timestamptz,
  pago_em timestamptz, justificativa text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT CASE WHEN p.pago_em IS NULL THEN count(*) FILTER (WHERE p.pago_em IS NULL) OVER (
      PARTITION BY p.fonte_recurso, p.categoria ORDER BY p.exigivel_em, p.id
    ) END,
    public.transparencia_texto(c.numero, o.id), m.valor_liquido, p.exigivel_em, p.pago_em,
    CASE WHEN p.quebra_ordem THEN public.transparencia_texto(p.justificativa_quebra, o.id) END
  FROM public.organizacao o
  JOIN public.pagamento_ordem p ON p.organizacao_id = o.id
  JOIN public.contrato c ON c.id = p.contrato_id AND c.organizacao_id = o.id
  JOIN public.medicao m ON m.id = p.medicao_id AND m.contrato_id = c.id AND m.organizacao_id = o.id
  WHERE o.slug_publico = p_slug AND o.tipo = 'orgao'
  ORDER BY p.exigivel_em, p.id
$$;

REVOKE ALL ON FUNCTION public.transparencia_orgao(text), public.transparencia_contratos(text),
  public.transparencia_atas(text), public.transparencia_pagamentos(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.transparencia_orgao(text), public.transparencia_contratos(text),
  public.transparencia_atas(text), public.transparencia_pagamentos(text) TO fiscalize_app;
