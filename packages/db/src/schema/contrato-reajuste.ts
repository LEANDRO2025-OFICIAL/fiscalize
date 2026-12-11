import { bigint, date, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { contrato } from "./contrato";
import { organizacao } from "./organizacao";
import { usuario } from "./usuario";

export const contratoReajuste = pgTable("contrato_reajuste", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizacaoId: uuid("organizacao_id").notNull().references(() => organizacao.id),
  contratoId: uuid("contrato_id").notNull().references(() => contrato.id),
  indice: text("indice", { enum: ["IPCA", "INPC", "IGP-M", "INCC-DI"] }).notNull(),
  dataBase: date("data_base").notNull(),
  anualidade: date("anualidade").notNull(),
  indiceInicial: numeric("indice_inicial", { precision: 20, scale: 8 }).notNull(),
  indiceFinal: numeric("indice_final", { precision: 20, scale: 8 }).notNull(),
  percentual: numeric("percentual", { precision: 31, scale: 8 }).notNull(),
  valorAnteriorCentavos: bigint("valor_anterior_centavos", { mode: "number" }).notNull(),
  valorNovoCentavos: bigint("valor_novo_centavos", { mode: "number" }).notNull(),
  saldoAnteriorCentavos: bigint("saldo_anterior_centavos", { mode: "number" }).notNull(),
  saldoNovoCentavos: bigint("saldo_novo_centavos", { mode: "number" }).notNull(),
  situacao: text("situacao", { enum: ["proposto", "apostilado"] }).notNull().default("proposto"),
  criadoPor: uuid("criado_por").notNull().references(() => usuario.id),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("contrato_reajuste_calculo_uq").on(
  t.organizacaoId, t.contratoId, t.dataBase, t.anualidade, t.indice, t.indiceInicial, t.indiceFinal,
  t.valorAnteriorCentavos, t.saldoAnteriorCentavos,
)]);
