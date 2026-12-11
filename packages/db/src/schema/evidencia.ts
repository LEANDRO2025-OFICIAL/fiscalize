import { pgTable, text, timestamp, uuid, bigint, index, smallint, uniqueIndex } from "drizzle-orm/pg-core";
import { organizacao } from "./organizacao";
import { contrato } from "./contrato";
import { diarioObra, diarioObraComplemento } from "./diario-obra";
import { usuario } from "./usuario";
import { evidenciaTipoEnum } from "./enums";

export const evidencia = pgTable("evidencia", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizacaoId: uuid("organizacao_id").notNull().references(() => organizacao.id),
  contratoId: uuid("contrato_id").notNull().references(() => contrato.id),
  enviadoPorId: uuid("enviado_por_id").notNull().references(() => usuario.id),
  tipo: evidenciaTipoEnum("tipo").notNull(),
  nomeArquivo: text("nome_arquivo").notNull(),
  mime: text("mime"),
  ocorrenciaId: uuid("ocorrencia_id"),
  diarioObraId: uuid("diario_obra_id").references(() => diarioObra.id),
  diarioComplementoId: uuid("diario_complemento_id").references(() => diarioObraComplemento.id),
  diarioFotoPosicao: smallint("diario_foto_posicao"),
  chaveS3: text("chave_s3").notNull(),
  sha256: text("sha256").notNull(),
  tamanhoBytes: bigint("tamanho_bytes", { mode: "number" }).notNull(),
  observacao: text("observacao"),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("evidencia_contrato_idx").on(t.contratoId),
  index("evidencia_sha_idx").on(t.sha256),
  uniqueIndex("evidencia_diario_foto_posicao_idx").on(t.diarioObraId, t.diarioFotoPosicao),
]);
