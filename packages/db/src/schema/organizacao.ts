import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

export const organizacao = pgTable("organizacao", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  tipo: text("tipo").notNull(),
  cnpj: text("cnpj").notNull(),
  slugPublico: text("slug_publico"),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("organizacao_cnpj_uq").on(t.cnpj),
  uniqueIndex("organizacao_slug_publico_uq").on(t.slugPublico),
  index("organizacao_tipo_idx").on(t.tipo),
  check("organizacao_slug_publico_chk", sql`${t.slugPublico} IS NULL OR (
    ${t.tipo} = 'orgao' AND ${t.slugPublico} ~ '^[a-z0-9-]{3,40}$' AND ${t.slugPublico} <> 'demonstracao'
  )`),
]);
