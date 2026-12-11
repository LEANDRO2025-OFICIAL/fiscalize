import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { Tx } from "@contratacao/db/client";
import { contrato, medicao, pagamentoOrdem } from "@contratacao/db/schema";
import { pagamentos } from "@contratacao/domain";
import type { Sessao } from "@/lib/sessao";

export function podeGerirPagamentos(papel: Sessao["papel"]) {
  return papel === "administrador" || papel === "controlador";
}

export const fonteNaoInformada = "Fonte não informada";
const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
});

export function momentoPagamento(momento: Date) {
  return dataHora.format(momento);
}

export function travarPagamentos(db: Tx, org: string) {
  // O ateste e o pagamento precisam enxergar a mesma fila dentro do órgão.
  return db.execute(sql`SELECT pg_advisory_xact_lock(3200, hashtext(${org}))`);
}

export async function carregarFilaPagamentos(db: Tx, org: string, agora = new Date()) {
  const registros = await db.select({
    id: pagamentoOrdem.id, contratoId: pagamentoOrdem.contratoId, medicaoId: pagamentoOrdem.medicaoId,
    fonteRecurso: pagamentoOrdem.fonteRecurso, categoria: pagamentoOrdem.categoria,
    notaFiscal: pagamentoOrdem.notaFiscal, exigivelEm: pagamentoOrdem.exigivelEm, pagoEm: pagamentoOrdem.pagoEm,
    quebraOrdem: pagamentoOrdem.quebraOrdem, justificativaQuebra: pagamentoOrdem.justificativaQuebra,
    numeroContrato: contrato.numero, fornecedor: contrato.fornecedorNome, numeroMedicao: medicao.numero,
    valorLiquido: medicao.valorLiquido,
  }).from(pagamentoOrdem)
    .innerJoin(contrato, and(eq(contrato.id, pagamentoOrdem.contratoId), eq(contrato.organizacaoId, org)))
    .innerJoin(medicao, and(eq(medicao.id, pagamentoOrdem.medicaoId), eq(medicao.organizacaoId, org), eq(medicao.contratoId, contrato.id)))
    .where(eq(pagamentoOrdem.organizacaoId, org));
  return pagamentos.montarFila(registros, agora);
}

export function medicoesParaAteste(db: Tx, org: string, medicaoId?: string) {
  return db.select({
    medicaoId: medicao.id, numeroMedicao: medicao.numero, contratoId: contrato.id, numeroContrato: contrato.numero,
    categoriaContrato: contrato.categoria, fonteRecurso: contrato.fonteRecurso, fornecedor: contrato.fornecedorNome,
  }).from(medicao)
    .innerJoin(contrato, and(eq(contrato.id, medicao.contratoId), eq(contrato.organizacaoId, org)))
    .leftJoin(pagamentoOrdem, and(eq(pagamentoOrdem.medicaoId, medicao.id), eq(pagamentoOrdem.organizacaoId, org)))
    .where(and(eq(medicao.organizacaoId, org), eq(medicao.situacao, "aprovada"), isNull(pagamentoOrdem.id),
      medicaoId ? eq(medicao.id, medicaoId) : undefined))
    .orderBy(contrato.numero, desc(medicao.numero));
}
