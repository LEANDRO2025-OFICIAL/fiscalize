import { sql } from "drizzle-orm";
import {
  type AnyPgColumn, boolean, check, date, foreignKey, index, integer, jsonb, numeric,
  pgTable, text, timestamp, unique, uuid,
} from "drizzle-orm/pg-core";
import { organizacao } from "./organizacao";
import { usuario } from "./usuario";

const orgao = () => uuid("orgao_id").notNull().references(() => organizacao.id);
const id = () => uuid("id").primaryKey().defaultRandom();
const instante = (nome: string) => timestamp(nome, { withTimezone: true });
const classeRisco = ["alto", "medio", "baixo"] as const;
export const origensControle = ["TCU", "TCE", "CGU", "auditoria_interna"] as const;
export const situacoesControle = ["aberta", "em_tratativa", "atendida", "vencida"] as const;

type FatoresRisco = { criticidade: number; dependencia: number; historico: number; folga: number };
export interface ItemRelatorioRisco {
  id: string;
  objeto: string;
  planoVersao: number;
  classe: typeof classeRisco[number];
  fatores: FatoresRisco;
  score: number;
}

export const exercicios = pgTable("exercicios", {
  id: id(),
  orgaoId: orgao(),
  ano: integer("ano").notNull(),
  status: text("status", { enum: ["aberto", "fechado"] }).notNull().default("aberto"),
  dataAbertura: instante("data_abertura").notNull().defaultNow(),
  dataFechamento: instante("data_fechamento"),
}, (t) => [
  check("exercicios_ano_check", sql`${t.ano} BETWEEN 1 AND 9999`),
  check("exercicios_status_check", sql`${t.status} IN ('aberto', 'fechado')`),
  unique().on(t.orgaoId, t.ano),
  unique().on(t.orgaoId, t.id),
]);

export const planosContratacao = pgTable("planos_contratacao", {
  id: id(),
  orgaoId: orgao(),
  exercicioId: uuid("exercicio_id").notNull(),
  versao: integer("versao").notNull().default(1),
  dataImportacao: instante("data_importacao").notNull().defaultNow(),
  origem: text("origem", { enum: ["manual", "importacao_pca", "importacao_csv"] }).notNull(),
  status: text("status", { enum: ["em_elaboracao", "classificado", "aprovado"] }).notNull().default("em_elaboracao"),
}, (t) => [
  foreignKey({ columns: [t.orgaoId, t.exercicioId], foreignColumns: [exercicios.orgaoId, exercicios.id] }),
  check("planos_contratacao_origem_check", sql`${t.origem} IN ('manual', 'importacao_pca', 'importacao_csv')`),
  check("planos_contratacao_status_check", sql`${t.status} IN ('em_elaboracao', 'classificado', 'aprovado')`),
  unique().on(t.orgaoId, t.exercicioId, t.versao),
  unique().on(t.orgaoId, t.id),
]);

export const itensPlano = pgTable("itens_plano", {
  id: id(),
  orgaoId: orgao(),
  planoId: uuid("plano_id").notNull(),
  objeto: text("objeto").notNull(),
  quantidade: numeric("quantidade", { precision: 15, scale: 4 }),
  valorEstimado: numeric("valor_estimado", { precision: 15, scale: 2 }),
  unidadeResponsavel: text("unidade_responsavel"),
  prazo: date("prazo"),
  dotacao: text("dotacao"),
  categoria: text("categoria"),
  classeRisco: text("classe_risco", { enum: classeRisco }),
  fatoresRisco: jsonb("fatores_risco").$type<FatoresRisco>(),
  dataCalculo: instante("data_calculo"),
  responsavelId: uuid("responsavel_id").references(() => usuario.id),
}, (t) => [
  foreignKey({ columns: [t.orgaoId, t.planoId], foreignColumns: [planosContratacao.orgaoId, planosContratacao.id] }),
  unique().on(t.orgaoId, t.id),
  check("itens_plano_classe_risco_check", sql`${t.classeRisco} IN ('alto', 'medio', 'baixo')`),
  index("itens_plano_plano_idx").on(t.orgaoId, t.planoId),
]);

export const avaliacoesRisco = pgTable("avaliacoes_risco", {
  id: id(),
  orgaoId: orgao(),
  itemPlanoId: uuid("item_plano_id").notNull(),
  classe: text("classe", { enum: classeRisco }).notNull(),
  fatores: jsonb("fatores").$type<FatoresRisco>().notNull(),
  metodo: text("metodo", { enum: ["automatico", "manual", "hibrido"] }).notNull(),
  calculadoEm: instante("calculado_em").notNull().defaultNow(),
  responsavelId: uuid("responsavel_id").references(() => usuario.id),
}, (t) => [
  foreignKey({ columns: [t.orgaoId, t.itemPlanoId], foreignColumns: [itensPlano.orgaoId, itensPlano.id] }),
  check("avaliacoes_risco_classe_check", sql`${t.classe} IN ('alto', 'medio', 'baixo')`),
  check("avaliacoes_risco_metodo_check", sql`${t.metodo} IN ('automatico', 'manual', 'hibrido')`),
  index("avaliacoes_risco_item_idx").on(t.orgaoId, t.itemPlanoId),
]);

export const relatoriosRisco = pgTable("relatorios_risco", {
  id: id(),
  orgaoId: orgao(),
  exercicioId: uuid("exercicio_id").notNull(),
  versao: integer("versao").notNull().default(1),
  itens: jsonb("itens").$type<ItemRelatorioRisco[]>().notNull(),
  parecer: text("parecer"),
  responsavelId: uuid("responsavel_id").notNull().references(() => usuario.id),
  dataEmissao: instante("data_emissao").notNull().defaultNow(),
}, (t) => [
  foreignKey({ columns: [t.orgaoId, t.exercicioId], foreignColumns: [exercicios.orgaoId, exercicios.id] }),
  unique().on(t.orgaoId, t.exercicioId, t.versao),
]);

export const recomendacoesControle = pgTable("recomendacoes_controle", {
  id: id(),
  orgaoId: orgao(),
  origem: text("origem", { enum: origensControle }).notNull(),
  numero: text("numero").notNull(),
  processo: text("processo"),
  tema: text("tema").notNull(),
  determinacao: text("determinacao").notNull(),
  responsavelId: uuid("responsavel_id").notNull().references(() => usuario.id),
  prazo: date("prazo").notNull(),
  situacao: text("situacao", { enum: situacoesControle }).notNull().default("aberta"),
  reincidencia: boolean("reincidencia").notNull().default(false),
  cicloAnteriorId: uuid("ciclo_anterior_id"),
  criadoEm: instante("criado_em").notNull().defaultNow(),
  atualizadoEm: instante("atualizado_em").notNull().defaultNow(),
}, (t) => [
  foreignKey({
    columns: [t.orgaoId, t.cicloAnteriorId],
    foreignColumns: [t.orgaoId, t.id] as [AnyPgColumn, AnyPgColumn],
  }),
  unique().on(t.orgaoId, t.id),
  check("recomendacoes_controle_origem_check", sql`${t.origem} IN ('TCU', 'TCE', 'CGU', 'auditoria_interna')`),
  check("recomendacoes_controle_situacao_check", sql`${t.situacao} IN ('aberta', 'em_tratativa', 'atendida', 'vencida')`),
  index("recomendacoes_controle_prazo_idx").on(t.orgaoId, t.prazo),
]);

export const evidenciasControle = pgTable("evidencias_controle", {
  id: id(),
  orgaoId: orgao(),
  entidadeOrigem: text("entidade_origem", { enum: ["recomendacao_controle"] }).notNull().default("recomendacao_controle"),
  entidadeId: uuid("entidade_id").notNull(),
  versao: integer("versao").notNull().default(1),
  arquivo: text("arquivo").notNull(),
  nomeArquivo: text("nome_arquivo").notNull(),
  hash: text("hash").notNull(),
  autorId: uuid("autor_id").notNull().references(() => usuario.id),
  data: instante("data").notNull().defaultNow(),
  tamanho: integer("tamanho"),
  tipoMime: text("tipo_mime"),
}, (t) => [
  foreignKey({ columns: [t.orgaoId, t.entidadeId], foreignColumns: [recomendacoesControle.orgaoId, recomendacoesControle.id] }),
  check("evidencias_controle_entidade_origem_check", sql`${t.entidadeOrigem} = 'recomendacao_controle'`),
  check("evidencias_controle_hash_check", sql`${t.hash} ~ '^[0-9a-f]{64}$'`),
  unique().on(t.orgaoId, t.entidadeId, t.versao),
]);
