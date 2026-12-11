import { boolean, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { contrato } from "./contrato";
import { medicao } from "./medicao";
import { organizacao } from "./organizacao";
import { usuario } from "./usuario";

export const pagamentoOrdem = pgTable("pagamento_ordem", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizacaoId: uuid("organizacao_id").notNull().references(() => organizacao.id),
  contratoId: uuid("contrato_id").notNull().references(() => contrato.id),
  medicaoId: uuid("medicao_id").notNull().unique().references(() => medicao.id),
  fonteRecurso: text("fonte_recurso"),
  categoria: text("categoria", { enum: ["bens", "locacao", "servico", "obra"] }).notNull(),
  notaFiscal: text("nota_fiscal").notNull(),
  exigivelEm: timestamp("exigivel_em", { withTimezone: true }).notNull(),
  pagoEm: timestamp("pago_em", { withTimezone: true }),
  quebraOrdem: boolean("quebra_ordem").notNull().default(false),
  justificativaQuebra: text("justificativa_quebra"),
  criadoPor: uuid("criado_por").notNull().references(() => usuario.id),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("pagamento_ordem_fila_idx").on(t.organizacaoId, t.fonteRecurso, t.categoria, t.exigivelEm, t.id)]);
