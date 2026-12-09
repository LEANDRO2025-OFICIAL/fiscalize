-- Fase preparatória (Lei 14.133/2021, art. 18): processo ligado a um item do PCA, com DFD,
-- pesquisa de preços, ETP e TR, e vínculo opcional com a licitação. Aditiva e idempotente.

-- Permite a chave estrangeira composta (órgão, licitação): o vínculo nunca cruza órgãos.
CREATE UNIQUE INDEX IF NOT EXISTS licitacao_org_id_uq ON licitacao(organizacao_id, id);

CREATE TABLE IF NOT EXISTS processos_preparatorios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  orgao_id uuid NOT NULL REFERENCES organizacao(id),
  item_plano_id uuid NOT NULL,
  objeto text NOT NULL,
  dfd jsonb,
  dfd_salvo_em timestamptz,
  metodo_preco text NOT NULL DEFAULT 'mediana' CHECK (metodo_preco IN ('mediana', 'media', 'menor')),
  analise_precos jsonb,
  analise_em timestamptz,
  licitacao_id uuid,
  revisao integer NOT NULL DEFAULT 0 CHECK (revisao >= 0),
  criado_por_id uuid NOT NULL REFERENCES usuario(id),
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (orgao_id, item_plano_id) REFERENCES itens_plano(orgao_id, id),
  FOREIGN KEY (orgao_id, licitacao_id) REFERENCES licitacao(organizacao_id, id),
  UNIQUE (orgao_id, item_plano_id),
  UNIQUE (orgao_id, id)
);
-- Contador de revisão: sobe a cada mudança em DFD, cotações, método ou ETP. O documento gerado guarda a
-- revisão em que nasceu; é atual enquanto ela coincidir com a do processo (sem depender de relógio).
ALTER TABLE processos_preparatorios ADD COLUMN IF NOT EXISTS revisao integer NOT NULL DEFAULT 0 CHECK (revisao >= 0);
-- Uma licitação instrui no máximo um processo. O índice único parcial substitui o índice simples anterior.
DROP INDEX IF EXISTS processos_preparatorios_licitacao_idx;
-- Banco que recebeu a versão anterior desta migração pode ter a mesma licitação em mais de um processo
-- (era permitido). Fica o vínculo do processo mais antigo; os demais são desfeitos para o índice nascer.
-- Depois do índice a duplicidade não se repete, então reaplicar não altera nada.
UPDATE processos_preparatorios p SET licitacao_id = NULL
WHERE p.licitacao_id IS NOT NULL AND EXISTS (
  SELECT 1 FROM processos_preparatorios o
  WHERE o.orgao_id = p.orgao_id AND o.licitacao_id = p.licitacao_id AND (o.criado_em, o.id) < (p.criado_em, p.id)
);
CREATE UNIQUE INDEX IF NOT EXISTS processos_preparatorios_licitacao_uq
  ON processos_preparatorios(orgao_id, licitacao_id) WHERE licitacao_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS cotacoes_preco (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  orgao_id uuid NOT NULL REFERENCES organizacao(id),
  processo_id uuid NOT NULL,
  item_indice integer NOT NULL DEFAULT 0 CHECK (item_indice >= 0),
  fonte text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('painel_precos', 'contratacao_similar', 'midia_especializada', 'fornecedor', 'nota_fiscal')),
  valor numeric(15,2) NOT NULL CHECK (valor > 0),
  data date NOT NULL,
  registrado_por_id uuid NOT NULL REFERENCES usuario(id),
  criado_em timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (orgao_id, processo_id) REFERENCES processos_preparatorios(orgao_id, id)
);
CREATE INDEX IF NOT EXISTS cotacoes_preco_processo_idx ON cotacoes_preco(orgao_id, processo_id);
-- Cada cotação pertence a um item do DFD (posição do item na lista, a partir de 0).
ALTER TABLE cotacoes_preco ADD COLUMN IF NOT EXISTS item_indice integer NOT NULL DEFAULT 0 CHECK (item_indice >= 0);

CREATE TABLE IF NOT EXISTS documentos_preparatorios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  orgao_id uuid NOT NULL REFERENCES organizacao(id),
  processo_id uuid NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('etp', 'tr')),
  versao integer NOT NULL DEFAULT 1 CHECK (versao > 0),
  titulo text NOT NULL,
  aviso text NOT NULL,
  secoes jsonb NOT NULL,
  pendencias jsonb NOT NULL,
  insumos jsonb NOT NULL,
  status text NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho', 'concluido')),
  revisao_processo integer NOT NULL DEFAULT 0 CHECK (revisao_processo >= 0),
  gerado_por_id uuid NOT NULL REFERENCES usuario(id),
  gerado_em timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (orgao_id, processo_id) REFERENCES processos_preparatorios(orgao_id, id),
  UNIQUE (orgao_id, processo_id, tipo)
);
ALTER TABLE documentos_preparatorios ADD COLUMN IF NOT EXISTS revisao_processo integer NOT NULL DEFAULT 0 CHECK (revisao_processo >= 0);

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['processos_preparatorios','cotacoes_preco','documentos_preparatorios'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant ON %I', t);
    EXECUTE format($f$CREATE POLICY tenant ON %I USING (orgao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid) WITH CHECK (orgao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)$f$, t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO fiscalize_app', t);
  END LOOP;
END $$;
