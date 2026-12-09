CREATE TABLE IF NOT EXISTS exercicios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  orgao_id uuid NOT NULL REFERENCES organizacao(id),
  ano integer NOT NULL CHECK (ano BETWEEN 1 AND 9999),
  status text NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto', 'fechado')),
  data_abertura timestamptz NOT NULL DEFAULT now(),
  data_fechamento timestamptz,
  UNIQUE (orgao_id, ano),
  UNIQUE (orgao_id, id)
);

CREATE TABLE IF NOT EXISTS planos_contratacao (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  orgao_id uuid NOT NULL REFERENCES organizacao(id),
  exercicio_id uuid NOT NULL,
  versao integer NOT NULL DEFAULT 1,
  data_importacao timestamptz NOT NULL DEFAULT now(),
  origem text NOT NULL CHECK (origem IN ('manual', 'importacao_pca', 'importacao_csv')),
  status text NOT NULL DEFAULT 'em_elaboracao' CHECK (status IN ('em_elaboracao', 'classificado', 'aprovado')),
  FOREIGN KEY (orgao_id, exercicio_id) REFERENCES exercicios(orgao_id, id),
  UNIQUE (orgao_id, exercicio_id, versao),
  UNIQUE (orgao_id, id)
);

CREATE TABLE IF NOT EXISTS itens_plano (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  orgao_id uuid NOT NULL REFERENCES organizacao(id),
  plano_id uuid NOT NULL,
  objeto text NOT NULL,
  quantidade numeric(15,4),
  valor_estimado numeric(15,2),
  unidade_responsavel text,
  prazo date,
  dotacao text,
  classe_risco text CHECK (classe_risco IN ('alto', 'medio', 'baixo')),
  fatores_risco jsonb,
  data_calculo timestamptz,
  responsavel_id uuid REFERENCES usuario(id),
  FOREIGN KEY (orgao_id, plano_id) REFERENCES planos_contratacao(orgao_id, id),
  UNIQUE (orgao_id, id)
);
CREATE INDEX IF NOT EXISTS itens_plano_plano_idx ON itens_plano(orgao_id, plano_id);

CREATE TABLE IF NOT EXISTS avaliacoes_risco (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  orgao_id uuid NOT NULL REFERENCES organizacao(id),
  item_plano_id uuid NOT NULL,
  classe text NOT NULL CHECK (classe IN ('alto', 'medio', 'baixo')),
  fatores jsonb NOT NULL,
  metodo text NOT NULL CHECK (metodo IN ('automatico', 'manual', 'hibrido')),
  calculado_em timestamptz NOT NULL DEFAULT now(),
  responsavel_id uuid REFERENCES usuario(id),
  FOREIGN KEY (orgao_id, item_plano_id) REFERENCES itens_plano(orgao_id, id)
);
CREATE INDEX IF NOT EXISTS avaliacoes_risco_item_idx ON avaliacoes_risco(orgao_id, item_plano_id);

CREATE TABLE IF NOT EXISTS relatorios_risco (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  orgao_id uuid NOT NULL REFERENCES organizacao(id),
  exercicio_id uuid NOT NULL,
  versao integer NOT NULL DEFAULT 1,
  itens jsonb NOT NULL,
  parecer text,
  responsavel_id uuid NOT NULL REFERENCES usuario(id),
  data_emissao timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (orgao_id, exercicio_id) REFERENCES exercicios(orgao_id, id),
  UNIQUE (orgao_id, exercicio_id, versao)
);

CREATE TABLE IF NOT EXISTS recomendacoes_controle (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  orgao_id uuid NOT NULL REFERENCES organizacao(id),
  origem text NOT NULL CHECK (origem IN ('TCU', 'TCE', 'CGU', 'auditoria_interna')),
  numero text NOT NULL,
  processo text,
  tema text NOT NULL,
  determinacao text NOT NULL,
  responsavel_id uuid NOT NULL REFERENCES usuario(id),
  prazo date NOT NULL,
  situacao text NOT NULL DEFAULT 'aberta' CHECK (situacao IN ('aberta', 'em_tratativa', 'atendida', 'vencida')),
  reincidencia boolean NOT NULL DEFAULT false,
  ciclo_anterior_id uuid,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (orgao_id, ciclo_anterior_id) REFERENCES recomendacoes_controle(orgao_id, id),
  UNIQUE (orgao_id, id)
);
CREATE INDEX IF NOT EXISTS recomendacoes_controle_prazo_idx ON recomendacoes_controle(orgao_id, prazo);

CREATE TABLE IF NOT EXISTS evidencias_controle (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  orgao_id uuid NOT NULL REFERENCES organizacao(id),
  entidade_origem text NOT NULL DEFAULT 'recomendacao_controle' CHECK (entidade_origem = 'recomendacao_controle'),
  entidade_id uuid NOT NULL,
  versao integer NOT NULL DEFAULT 1,
  arquivo text NOT NULL,
  nome_arquivo text NOT NULL,
  hash text NOT NULL CHECK (hash ~ '^[0-9a-f]{64}$'),
  autor_id uuid NOT NULL REFERENCES usuario(id),
  data timestamptz NOT NULL DEFAULT now(),
  tamanho integer,
  tipo_mime text,
  FOREIGN KEY (orgao_id, entidade_id) REFERENCES recomendacoes_controle(orgao_id, id),
  UNIQUE (orgao_id, entidade_id, versao)
);

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['exercicios','planos_contratacao','itens_plano','avaliacoes_risco','relatorios_risco','recomendacoes_controle','evidencias_controle'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant ON %I', t);
    EXECUTE format($f$CREATE POLICY tenant ON %I USING (orgao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid) WITH CHECK (orgao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)$f$, t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO fiscalize_app', t);
  END LOOP;
END $$;
