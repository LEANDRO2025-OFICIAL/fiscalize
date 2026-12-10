import { and, count, eq, isNull } from "drizzle-orm";
import type { Tx } from "@contratacao/db/client";
import { contratoGarantia, medicao, obrigacao, ocorrencia, penalidade, recebimento } from "@contratacao/db/schema";
import { encerramento } from "@contratacao/domain";

/** Usa a transação do órgão já aberta pelo chamador. */
export async function carregarChecklistEncerramento(
  db: Tx,
  org: string,
  contrato: { id: string; valorGlobal: string },
  dadosLocais: Partial<Pick<encerramento.DadosChecklistEncerramento, "medicoes" | "garantias" | "obrigacoesPendentes">>,
) {
  const id = contrato.id;
  const [recebimentos, medicoes, obrigacoesPendentes, ocorrencias, penalidades, garantias] = await Promise.all([
    db.select({ situacao: recebimento.situacao, medicaoId: recebimento.medicaoId })
      .from(recebimento).where(and(eq(recebimento.organizacaoId, org), eq(recebimento.contratoId, id),
        eq(recebimento.situacao, "conforme"), isNull(recebimento.medicaoId))).limit(1),
    dadosLocais.medicoes ?? db.select({ situacao: medicao.situacao, valorLiquido: medicao.valorLiquido })
      .from(medicao).where(and(eq(medicao.organizacaoId, org), eq(medicao.contratoId, id))),
    dadosLocais.obrigacoesPendentes ?? db.select({ total: count() }).from(obrigacao)
      .where(and(eq(obrigacao.organizacaoId, org), eq(obrigacao.contratoId, id))).then(([linha]) => linha?.total ?? 0),
    db.select({ status: ocorrencia.status }).from(ocorrencia)
      .where(and(eq(ocorrencia.organizacaoId, org), eq(ocorrencia.contratoId, id), eq(ocorrencia.status, "aberta"))),
    db.select({ situacao: penalidade.situacao }).from(penalidade)
      .where(and(eq(penalidade.organizacaoId, org), eq(penalidade.contratoId, id))),
    dadosLocais.garantias ?? db.select({ situacao: contratoGarantia.situacao }).from(contratoGarantia)
      .where(and(eq(contratoGarantia.organizacaoId, org), eq(contratoGarantia.contratoId, id))),
  ]);

  return encerramento.checklistEncerramento({
    valorGlobal: contrato.valorGlobal,
    recebimentos, medicoes, obrigacoesPendentes, ocorrencias, penalidades, garantias,
    // O campo de processo das recomendações é texto livre e o esquema atual não vincula recomendações ao contrato.
    determinacoes: [],
  });
}
