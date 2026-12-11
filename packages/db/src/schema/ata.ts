import { sql } from "drizzle-orm";
import { bigint, check, date, index, integer, numeric, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { contrato } from "./contrato";
import { organizacao } from "./organizacao";
import { usuario } from "./usuario";

export const ataRegistroPreco = pgTable("ata_registro_preco", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizacaoId: uuid("organizacao_id").notNull().references(() => organizacao.id),
  numero: text("numero").notNull(),
  ano: integer("ano").notNull(),
  objeto: text("objeto").notNull(),
  fornecedorNome: text("fornecedor_nome").notNull(),
  fornecedorCnpj: text("fornecedor_cnpj").notNull(),
  dataAssinatura: date("data_assinatura").notNull(),
  vigenciaFim: date("vigencia_fim").notNull(),
  prorrogadaAte: date("prorrogada_ate"),
  situacao: text("situacao", { enum: ["ativa", "cancelada"] }).notNull().default("ativa"),
  criadoPor: uuid("criado_por").notNull().references(() => usuario.id),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("ata_registro_preco_organizacao_id_ano_numero_key").on(t.organizacaoId, t.ano, t.numero),
  check("ata_registro_preco_ano_check", sql`${t.ano} BETWEEN 1 AND 9999`),
  check("ata_registro_preco_fornecedor_cnpj_check", sql`${t.fornecedorCnpj} ~ '^[0-9]{14}$'`),
  check("ata_registro_preco_vigencia_fim_check", sql`${t.vigenciaFim} >= ${t.dataAssinatura}`),
  check("ata_registro_preco_check", sql`${t.prorrogadaAte} > ${t.vigenciaFim}`),
  check("ata_registro_preco_situacao_check", sql`${t.situacao} IN ('ativa', 'cancelada')`),
]);

export const ataItem = pgTable("ata_item", {
  id: uuid("id").primaryKey().defaultRandom(),
  ataId: uuid("ata_id").notNull().references(() => ataRegistroPreco.id),
  numeroItem: integer("numero_item").notNull(),
  descricao: text("descricao").notNull(),
  unidade: text("unidade").notNull(),
  quantidadeRegistrada: numeric("quantidade_registrada", { precision: 18, scale: 4 }).notNull(),
  valorUnitarioCentavos: bigint("valor_unitario_centavos", { mode: "bigint" }).notNull(),
  quantidadeConsumida: numeric("quantidade_consumida", { precision: 18, scale: 4 }).notNull().default("0"),
  dataUltrapassagem: date("data_ultrapassagem"),
}, (t) => [
  unique("ata_item_ata_id_numero_item_key").on(t.ataId, t.numeroItem),
  check("ata_item_numero_item_check", sql`${t.numeroItem} > 0`),
  check("ata_item_quantidade_registrada_check", sql`${t.quantidadeRegistrada} > 0 AND ${t.quantidadeRegistrada} <> 'NaN'::numeric`),
  check("ata_item_valor_unitario_centavos_check", sql`${t.valorUnitarioCentavos} >= 0`),
  check("ata_item_quantidade_consumida_check", sql`${t.quantidadeConsumida} BETWEEN 0 AND ${t.quantidadeRegistrada}`),
]);

export const ataConsumo = pgTable("ata_consumo", {
  id: uuid("id").primaryKey().defaultRandom(),
  ataItemId: uuid("ata_item_id").notNull().references(() => ataItem.id),
  quantidade: numeric("quantidade", { precision: 18, scale: 4 }).notNull(),
  data: date("data").notNull(),
  contratoId: uuid("contrato_id").references(() => contrato.id),
  documento: text("documento").notNull(),
  criadoPor: uuid("criado_por").notNull().references(() => usuario.id),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("ata_consumo_item_idx").on(t.ataItemId, t.data),
  check("ata_consumo_quantidade_check", sql`${t.quantidade} > 0 AND ${t.quantidade} <> 'NaN'::numeric`),
  check("ata_consumo_documento_check", sql`btrim(${t.documento}) <> ''`),
]);

export const ataEvento = pgTable("ata_evento", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizacaoId: uuid("organizacao_id").notNull().references(() => organizacao.id),
  ataId: uuid("ata_id").notNull().references(() => ataRegistroPreco.id),
  tipo: text("tipo", { enum: ["prorrogacao", "cancelamento"] }).notNull(),
  prorrogadaAte: date("prorrogada_ate"),
  motivo: text("motivo").notNull(),
  criadoPor: uuid("criado_por").notNull().references(() => usuario.id),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("ata_evento_ata_idx").on(t.organizacaoId, t.ataId)]);
