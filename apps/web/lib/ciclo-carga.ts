import { and, count, eq } from "drizzle-orm";
import type { Tx } from "@contratacao/db/client";
import { contrato, exercicios, itensPlano, licitacao, medicao, planosContratacao, processosPreparatorios } from "@contratacao/db/schema";
import { elosDoCiclo, type ChaveElo, type EloCiclo } from "./ciclo";

type Partida = { processoId: string } | { licitacaoId: string } | { contratoId: string };

/**
 * Lê, na transação do órgão, os registros do ciclo a partir de um deles e devolve os elos da faixa.
 * Toda consulta filtra pelo órgão, além do RLS. Fornecedor não vê o planejamento: recebe `null`.
 */
export async function carregarCiclo(tx: Tx, orgaoId: string, papel: string, partida: Partida): Promise<EloCiclo[] | null> {
  if (papel === "fornecedor") return null;
  const atual: ChaveElo = "contratoId" in partida ? "contrato" : "licitacaoId" in partida ? "licitacao" : "processo";

  const contratoPor = async (filtro: ReturnType<typeof eq>) => (await tx
    .select({ id: contrato.id, numero: contrato.numero, licitacaoId: contrato.licitacaoId, processoId: contrato.processoPreparatorioId })
    .from(contrato).where(and(eq(contrato.organizacaoId, orgaoId), filtro)))[0] ?? null;
  const processoPor = async (filtro: ReturnType<typeof eq>) => (await tx
    .select({ id: processosPreparatorios.id, objeto: processosPreparatorios.objeto, licitacaoId: processosPreparatorios.licitacaoId, itemPlanoId: processosPreparatorios.itemPlanoId })
    .from(processosPreparatorios).where(and(eq(processosPreparatorios.orgaoId, orgaoId), filtro)))[0] ?? null;

  let c = "contratoId" in partida ? await contratoPor(eq(contrato.id, partida.contratoId)) : null;
  let p = "processoId" in partida ? await processoPor(eq(processosPreparatorios.id, partida.processoId)) : null;
  const licitacaoId = "licitacaoId" in partida ? partida.licitacaoId : c?.licitacaoId ?? p?.licitacaoId ?? null;
  const [l] = licitacaoId
    ? await tx.select({ id: licitacao.id, numero: licitacao.numero }).from(licitacao).where(and(eq(licitacao.organizacaoId, orgaoId), eq(licitacao.id, licitacaoId)))
    : [];
  if (!c && l) c = await contratoPor(eq(contrato.licitacaoId, l.id));
  // O contrato guarda o processo que o instruiu; sem contrato, vale o processo hoje vinculado à licitação.
  if (!p && c?.processoId) p = await processoPor(eq(processosPreparatorios.id, c.processoId));
  if (!p && l) p = await processoPor(eq(processosPreparatorios.licitacaoId, l.id));

  const [item] = p
    ? await tx.select({ id: itensPlano.id, objeto: itensPlano.objeto, exercicioId: exercicios.id, ano: exercicios.ano })
      .from(itensPlano)
      .innerJoin(planosContratacao, and(eq(planosContratacao.orgaoId, itensPlano.orgaoId), eq(planosContratacao.id, itensPlano.planoId)))
      .innerJoin(exercicios, and(eq(exercicios.orgaoId, planosContratacao.orgaoId), eq(exercicios.id, planosContratacao.exercicioId)))
      .where(and(eq(itensPlano.orgaoId, orgaoId), eq(itensPlano.id, p.itemPlanoId)))
    : [];
  const [medicoes] = c
    ? await tx.select({ n: count() }).from(medicao).where(and(eq(medicao.organizacaoId, orgaoId), eq(medicao.contratoId, c.id)))
    : [];

  return elosDoCiclo({
    item: item ?? null,
    processo: p && { id: p.id, objeto: p.objeto },
    licitacao: l ?? null,
    contrato: c && { id: c.id, numero: c.numero },
    medicoes: medicoes ? Number(medicoes.n) : null,
  }, atual);
}
