import { and, eq } from "drizzle-orm";
import type { Tx } from "@contratacao/db/client";
import { contrato, documentosPreparatorios, lance, licitacao, processosPreparatorios } from "@contratacao/db/schema";
import { lanceVencedor, rascunhoDoContrato, recusaDaGeracao, trConcluido } from "./contrato-da-licitacao";

/**
 * Lê, dentro da transação do órgão, tudo o que origina o contrato de uma licitação: a licitação, o
 * contrato que ela já gerou (se houver), os lances, o processo da fase preparatória vinculado e o TR.
 * Com `travar`, bloqueia a linha da licitação: duas gerações simultâneas passam uma de cada vez.
 */
export async function carregarOrigemDoContrato(tx: Tx, orgaoId: string, licitacaoId: string, opcoes: { travar?: boolean } = {}) {
  const consulta = tx.select().from(licitacao).where(and(eq(licitacao.organizacaoId, orgaoId), eq(licitacao.id, licitacaoId)));
  const [l] = await (opcoes.travar ? consulta.for("update") : consulta);
  if (!l) return null;
  const [existente] = await tx.select({ id: contrato.id, numero: contrato.numero }).from(contrato)
    .where(and(eq(contrato.organizacaoId, orgaoId), eq(contrato.licitacaoId, l.id)));
  const lances = await tx.select().from(lance).where(and(eq(lance.organizacaoId, orgaoId), eq(lance.licitacaoId, l.id)));
  const [processo] = await tx.select().from(processosPreparatorios)
    .where(and(eq(processosPreparatorios.orgaoId, orgaoId), eq(processosPreparatorios.licitacaoId, l.id)));
  const documentos = processo
    ? await tx.select().from(documentosPreparatorios)
      .where(and(eq(documentosPreparatorios.orgaoId, orgaoId), eq(documentosPreparatorios.processoId, processo.id)))
    : [];
  const tr = processo ? trConcluido(processo, documentos) : null;
  return {
    licitacao: l,
    contratoExistente: existente ?? null,
    processo: processo ?? null,
    vencedor: lanceVencedor(lances).vencedor,
    recusa: recusaDaGeracao({ situacao: l.situacao, contratoExistente: existente?.id ?? null }),
    rascunho: rascunhoDoContrato({ licitacao: l, lances, processoId: processo?.id ?? null, tr }),
  };
}
