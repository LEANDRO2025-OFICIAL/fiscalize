import { and, eq, sql } from "drizzle-orm";
import type { Tx } from "@contratacao/db/client";
import { contrato, cotacoesPreco, documentosPreparatorios, exercicios, itensPlano, licitacao, planosContratacao, processosPreparatorios, recomendacoesControle } from "@contratacao/db/schema";
import { planejamento } from "@contratacao/domain";
import { estadoDoProcesso } from "./fase-preparatoria";
import { painelDoCiclo, type PainelCiclo } from "./painel-ciclo";

/**
 * Busca, na transação do órgão, as linhas do painel do ciclo e entrega a contagem.
 * Toda consulta filtra pelo órgão, além do RLS. Fornecedor não vê o painel: recebe `null`.
 */
export async function carregarPainelCiclo(tx: Tx, orgaoId: string, papel: string, hoje: string): Promise<PainelCiclo | null> {
  if (papel === "fornecedor") return null;
  const itens = await tx.select({ ano: exercicios.ano, versao: planosContratacao.versao, classeRisco: itensPlano.classeRisco })
    .from(itensPlano)
    .innerJoin(planosContratacao, and(eq(planosContratacao.orgaoId, itensPlano.orgaoId), eq(planosContratacao.id, itensPlano.planoId)))
    .innerJoin(exercicios, and(eq(exercicios.orgaoId, planosContratacao.orgaoId), eq(exercicios.id, planosContratacao.exercicioId)))
    .where(eq(itensPlano.orgaoId, orgaoId));

  const processosBrutos = await tx.select().from(processosPreparatorios).where(eq(processosPreparatorios.orgaoId, orgaoId));
  const documentos = await tx.select().from(documentosPreparatorios).where(eq(documentosPreparatorios.orgaoId, orgaoId));
  const cotacoes = await tx.select({ processoId: cotacoesPreco.processoId, total: sql<number>`count(*)::int` }).from(cotacoesPreco)
    .where(eq(cotacoesPreco.orgaoId, orgaoId)).groupBy(cotacoesPreco.processoId);
  const totalCotacoes = new Map(cotacoes.map((c) => [c.processoId, c.total]));
  const processos = processosBrutos.map((p) => {
    const etapas = planejamento.andamentoProcesso(estadoDoProcesso(p, totalCotacoes.get(p.id) ?? 0, documentos.filter((d) => d.processoId === p.id)));
    const situacao = (etapa: string) => etapas.find((e) => e.etapa === etapa)?.situacao ?? "nao_iniciada";
    return { dfd: situacao("dfd"), precos: situacao("precos"), etp: situacao("etp"), tr: situacao("tr") };
  });

  const licitacoes = await tx.select({ situacao: licitacao.situacao }).from(licitacao).where(eq(licitacao.organizacaoId, orgaoId));
  const contratos = await tx.select({ situacao: contrato.situacao, dataFim: contrato.dataFim }).from(contrato).where(eq(contrato.organizacaoId, orgaoId));
  const recomendacoes = await tx.select({ situacao: recomendacoesControle.situacao, prazo: recomendacoesControle.prazo })
    .from(recomendacoesControle).where(eq(recomendacoesControle.orgaoId, orgaoId));

  return painelDoCiclo({ itens, processos, licitacoes, contratos, recomendacoes }, hoje);
}
