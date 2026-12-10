import { sql } from "drizzle-orm";
import { char, check, index, numeric, pgTable, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { contrato } from "./contrato";
import { organizacao } from "./organizacao";

export const contratoCronograma = pgTable("contrato_cronograma", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizacaoId: uuid("organizacao_id").notNull().references(() => organizacao.id),
  contratoId: uuid("contrato_id").notNull().references(() => contrato.id),
  competencia: char("competencia", { length: 7 }).notNull(),
  percentualFisicoPrevisto: numeric("percentual_fisico_previsto", { precision: 5, scale: 2 }).notNull(),
  valorPrevisto: numeric("valor_previsto", { precision: 18, scale: 2 }).notNull(),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("contrato_cronograma_org_idx").on(t.organizacaoId),
  unique("contrato_cronograma_contrato_id_competencia_key").on(t.contratoId, t.competencia),
  check("contrato_cronograma_competencia_check", sql`${t.competencia} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' AND left(${t.competencia}, 4) <> '0000'`),
  check("contrato_cronograma_percentual_fisico_previsto_check", sql`${t.percentualFisicoPrevisto} BETWEEN 0 AND 100`),
  check("contrato_cronograma_valor_previsto_check", sql`${t.valorPrevisto} >= 0 AND ${t.valorPrevisto} <> 'NaN'::numeric`),
]);
