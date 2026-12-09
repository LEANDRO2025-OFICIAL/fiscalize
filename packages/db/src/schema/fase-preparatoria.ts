import { sql } from "drizzle-orm";
import { check, date, foreignKey, index, integer, jsonb, numeric, pgTable, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { licitacao } from "./licitacao";
import { organizacao } from "./organizacao";
import { itensPlano } from "./planejamento-controle";
import { usuario } from "./usuario";

const orgao = () => uuid("orgao_id").notNull().references(() => organizacao.id);
const id = () => uuid("id").primaryKey().defaultRandom();
const instante = (nome: string) => timestamp(nome, { withTimezone: true });

export const metodosPreco = ["mediana", "media", "menor"] as const;
export const tiposFontePreco = ["painel_precos", "contratacao_similar", "midia_especializada", "fornecedor", "nota_fiscal"] as const;
export const tiposDocumentoPreparatorio = ["etp", "tr"] as const;
export const statusDocumentoPreparatorio = ["rascunho", "concluido"] as const;

// Espelham os tipos de @contratacao/domain (planejamento); este pacote não depende do domínio.
export interface DfdPreparatorio {
  unidadeRequisitante: string;
  responsavel: string;
  descricaoNecessidade: string;
  justificativa: string;
  itens: { descricao: string; quantidade: number; unidade: string; valorUnitarioEstimado?: number }[];
  dataPrevista: string;
  prioridade: "alta" | "media" | "baixa";
}
export interface CotacaoAnalisada {
  fonte: string;
  tipo: (typeof tiposFontePreco)[number];
  valor: number;
  data: string;
}
export interface AnaliseItemPreparatoria {
  metodo: (typeof metodosPreco)[number];
  estimativa: number | null;
  media: number | null;
  mediana: number | null;
  menor: number | null;
  maior: number | null;
  coeficienteVariacao: number | null;
  consideradas: CotacaoAnalisada[];
  excluidas: { cotacao: CotacaoAnalisada; motivo: "vencida" | "outlier_acima" | "outlier_abaixo"; detalhe: string }[];
  alertas: string[];
  criterios: string;
  fundamento: string;
  aviso: string;
}
/** Pesquisa de preços por item do DFD, com o valor total estimado (soma de quantidade × referência). */
export interface AnalisePrecosPreparatoria {
  metodo: (typeof metodosPreco)[number];
  itens: { indice: number; descricao: string; quantidade: number; unidade: string; analise: AnaliseItemPreparatoria | null; valorTotal: number | null }[];
  valorTotal: number | null;
  alertas: string[];
  criterios: string;
  fundamento: string;
  aviso: string;
}
export interface SecaoPreparatoria {
  id: string;
  titulo: string;
  texto: string;
  obrigatoria: boolean;
  pendente: boolean;
  justificada?: boolean;
}
export interface PendenciaPreparatoria {
  campo: string;
  mensagem: string;
  bloqueante: boolean;
  fundamento?: string;
}

export const processosPreparatorios = pgTable("processos_preparatorios", {
  id: id(),
  orgaoId: orgao(),
  itemPlanoId: uuid("item_plano_id").notNull(),
  objeto: text("objeto").notNull(),
  dfd: jsonb("dfd").$type<DfdPreparatorio>(),
  dfdSalvoEm: instante("dfd_salvo_em"),
  metodoPreco: text("metodo_preco", { enum: metodosPreco }).notNull().default("mediana"),
  analisePrecos: jsonb("analise_precos").$type<AnalisePrecosPreparatoria>(),
  analiseEm: instante("analise_em"),
  licitacaoId: uuid("licitacao_id"),
  revisao: integer("revisao").notNull().default(0),
  criadoPorId: uuid("criado_por_id").notNull().references(() => usuario.id),
  criadoEm: instante("criado_em").notNull().defaultNow(),
  atualizadoEm: instante("atualizado_em").notNull().defaultNow(),
}, (t) => [
  foreignKey({ columns: [t.orgaoId, t.itemPlanoId], foreignColumns: [itensPlano.orgaoId, itensPlano.id] }),
  foreignKey({ columns: [t.orgaoId, t.licitacaoId], foreignColumns: [licitacao.organizacaoId, licitacao.id] }),
  check("processos_preparatorios_metodo_preco_check", sql`${t.metodoPreco} IN ('mediana', 'media', 'menor')`),
  unique().on(t.orgaoId, t.itemPlanoId),
  unique().on(t.orgaoId, t.id),
  check("processos_preparatorios_revisao_check", sql`${t.revisao} >= 0`),
  uniqueIndex("processos_preparatorios_licitacao_uq").on(t.orgaoId, t.licitacaoId).where(sql`${t.licitacaoId} IS NOT NULL`),
]);

export const cotacoesPreco = pgTable("cotacoes_preco", {
  id: id(),
  orgaoId: orgao(),
  processoId: uuid("processo_id").notNull(),
  itemIndice: integer("item_indice").notNull().default(0),
  fonte: text("fonte").notNull(),
  tipo: text("tipo", { enum: tiposFontePreco }).notNull(),
  valor: numeric("valor", { precision: 15, scale: 2 }).notNull(),
  data: date("data").notNull(),
  registradoPorId: uuid("registrado_por_id").notNull().references(() => usuario.id),
  criadoEm: instante("criado_em").notNull().defaultNow(),
}, (t) => [
  foreignKey({ columns: [t.orgaoId, t.processoId], foreignColumns: [processosPreparatorios.orgaoId, processosPreparatorios.id] }),
  check("cotacoes_preco_tipo_check", sql`${t.tipo} IN ('painel_precos', 'contratacao_similar', 'midia_especializada', 'fornecedor', 'nota_fiscal')`),
  check("cotacoes_preco_valor_check", sql`${t.valor} > 0`),
  check("cotacoes_preco_item_indice_check", sql`${t.itemIndice} >= 0`),
  index("cotacoes_preco_processo_idx").on(t.orgaoId, t.processoId),
]);

export const documentosPreparatorios = pgTable("documentos_preparatorios", {
  id: id(),
  orgaoId: orgao(),
  processoId: uuid("processo_id").notNull(),
  tipo: text("tipo", { enum: tiposDocumentoPreparatorio }).notNull(),
  versao: integer("versao").notNull().default(1),
  titulo: text("titulo").notNull(),
  aviso: text("aviso").notNull(),
  secoes: jsonb("secoes").$type<SecaoPreparatoria[]>().notNull(),
  pendencias: jsonb("pendencias").$type<PendenciaPreparatoria[]>().notNull(),
  insumos: jsonb("insumos").$type<Record<string, string>>().notNull(),
  status: text("status", { enum: statusDocumentoPreparatorio }).notNull().default("rascunho"),
  revisaoProcesso: integer("revisao_processo").notNull().default(0),
  geradoPorId: uuid("gerado_por_id").notNull().references(() => usuario.id),
  geradoEm: instante("gerado_em").notNull().defaultNow(),
}, (t) => [
  foreignKey({ columns: [t.orgaoId, t.processoId], foreignColumns: [processosPreparatorios.orgaoId, processosPreparatorios.id] }),
  check("documentos_preparatorios_tipo_check", sql`${t.tipo} IN ('etp', 'tr')`),
  check("documentos_preparatorios_versao_check", sql`${t.versao} > 0`),
  check("documentos_preparatorios_status_check", sql`${t.status} IN ('rascunho', 'concluido')`),
  check("documentos_preparatorios_revisao_processo_check", sql`${t.revisaoProcesso} >= 0`),
  unique().on(t.orgaoId, t.processoId, t.tipo),
]);
