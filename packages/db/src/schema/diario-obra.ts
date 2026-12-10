import { sql } from "drizzle-orm";
import { check, date, index, integer, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { contrato } from "./contrato";
import { organizacao } from "./organizacao";
import { usuario } from "./usuario";

export const diarioObra = pgTable("diario_obra", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizacaoId: uuid("organizacao_id").notNull().references(() => organizacao.id),
  contratoId: uuid("contrato_id").notNull().references(() => contrato.id),
  data: date("data").notNull(),
  clima: text("clima", { enum: ["bom", "chuva_leve", "chuva_forte", "impraticavel"] }).notNull(),
  efetivoProprio: integer("efetivo_proprio").notNull(),
  efetivoTerceiros: integer("efetivo_terceiros").notNull(),
  servicosExecutados: text("servicos_executados").notNull(),
  ocorrencias: text("ocorrencias"),
  equipamentos: text("equipamentos"),
  autorId: uuid("autor_id").notNull().references(() => usuario.id),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("diario_obra_org_idx").on(t.organizacaoId),
  unique("diario_obra_contrato_id_data_key").on(t.contratoId, t.data),
  check("diario_obra_clima_check", sql`${t.clima} IN ('bom', 'chuva_leve', 'chuva_forte', 'impraticavel')`),
  check("diario_obra_efetivo_proprio_check", sql`${t.efetivoProprio} >= 0`),
  check("diario_obra_efetivo_terceiros_check", sql`${t.efetivoTerceiros} >= 0`),
]);

export const diarioObraComplemento = pgTable("diario_obra_complemento", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizacaoId: uuid("organizacao_id").notNull().references(() => organizacao.id),
  diarioId: uuid("diario_id").notNull().references(() => diarioObra.id),
  texto: text("texto").notNull(),
  autorId: uuid("autor_id").notNull().references(() => usuario.id),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("diario_obra_complemento_org_diario_idx").on(t.organizacaoId, t.diarioId),
]);
