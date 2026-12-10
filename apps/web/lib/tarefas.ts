import { cache } from "react";
import { and, count, eq, inArray, isNotNull, lte, ne, sql } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { contrato, contratoEquipe, contratoGarantia, contratoIndicador, medicao, medicaoIndicador, obrigacao, ocorrencia, penalidade, recebimento } from "@contratacao/db/schema";
import { hojeISO, tarefas as dominio } from "@contratacao/domain";

export type Tarefa = dominio.Tarefa;
export const PAPEIS_TAREFAS = ["administrador", "controlador", "fiscal"];

function somarDias(dataISO: string, dias: number): string {
  const [a, m, d] = dataISO.split("-").map(Number);
  return new Date(Date.UTC(a!, m! - 1, d! + dias)).toISOString().slice(0, 10);
}

// Carga agregada: uma consulta por fonte (sem N+1), todas no mesmo comOrganizacao. O escopo do fiscal
// segue lib/designacao.ts (fiscalId, contrato_equipe.usuario_id ou contrato sem designação) e é aplicado no domínio.
// Cache por requisição: layout (contador) e página compartilham o resultado.
export const buscarTarefas = cache(async (organizacaoId: string, usuarioId: string, papel: dominio.PapelTarefa, referencia?: string): Promise<Tarefa[]> => {
  if (!PAPEIS_TAREFAS.includes(papel)) return [];
  const hoje = referencia ?? hojeISO();
  const org = organizacaoId;
  const dados = await comOrganizacao(org, async (db) => {
    const [contratos, equipe, indicadores, medicoes, apurados, recebimentos, obrigacoes, ocorrencias, garantias, penalidades] = await Promise.all([
      db.select({ id: contrato.id, numero: contrato.numero, situacao: contrato.situacao, fiscalId: contrato.fiscalId })
        .from(contrato).where(and(eq(contrato.organizacaoId, org), ne(contrato.situacao, "encerrado"))),
      db.select({ contratoId: contratoEquipe.contratoId, usuarioId: contratoEquipe.usuarioId })
        .from(contratoEquipe).where(and(eq(contratoEquipe.organizacaoId, org), isNotNull(contratoEquipe.usuarioId))),
      db.select({ contratoId: contratoIndicador.contratoId, qtd: count() })
        .from(contratoIndicador).where(and(eq(contratoIndicador.organizacaoId, org), eq(contratoIndicador.ativo, true))).groupBy(contratoIndicador.contratoId),
      db.select({ id: medicao.id, contratoId: medicao.contratoId, numero: medicao.numero, competencia: medicao.competencia, situacao: medicao.situacao })
        .from(medicao).where(and(eq(medicao.organizacaoId, org), ne(medicao.situacao, "aprovada"))),
      // Só indicadores ainda ativos contam como apurados (um indicador desativado não falta nem sobra).
      db.select({ medicaoId: medicaoIndicador.medicaoId, qtd: count() })
        .from(medicaoIndicador)
        .innerJoin(medicao, eq(medicao.id, medicaoIndicador.medicaoId))
        .innerJoin(contratoIndicador, eq(contratoIndicador.id, medicaoIndicador.indicadorId))
        .where(and(eq(medicaoIndicador.organizacaoId, org), ne(medicao.situacao, "aprovada"), eq(contratoIndicador.ativo, true)))
        .groupBy(medicaoIndicador.medicaoId),
      db.select({ id: recebimento.id, contratoId: recebimento.contratoId, data: recebimento.data, situacao: recebimento.situacao })
        .from(recebimento).where(and(eq(recebimento.organizacaoId, org), eq(recebimento.situacao, "pendente"))),
      db.select({ id: obrigacao.id, contratoId: obrigacao.contratoId, descricao: obrigacao.descricao, dataLimite: obrigacao.dataLimite })
        .from(obrigacao).where(and(eq(obrigacao.organizacaoId, org), isNotNull(obrigacao.dataLimite), lte(obrigacao.dataLimite, somarDias(hoje, dominio.JANELA_OBRIGACAO_DIAS)))),
      db.select({ id: ocorrencia.id, contratoId: ocorrencia.contratoId, tipo: ocorrencia.tipo, gravidade: ocorrencia.gravidade, descricao: ocorrencia.descricao, prazo: ocorrencia.prazo, status: ocorrencia.status, criadoEm: sql<string>`to_char(${ocorrencia.criadoEm} at time zone 'America/Sao_Paulo', 'YYYY-MM-DD')` })
        .from(ocorrencia).where(and(eq(ocorrencia.organizacaoId, org), ne(ocorrencia.status, "resolvida"))),
      db.select({ id: contratoGarantia.id, contratoId: contratoGarantia.contratoId, vencimento: contratoGarantia.vencimento, situacao: contratoGarantia.situacao })
        .from(contratoGarantia).where(and(eq(contratoGarantia.organizacaoId, org), eq(contratoGarantia.situacao, "vigente"), lte(contratoGarantia.vencimento, somarDias(hoje, dominio.JANELA_GARANTIA_DIAS)))),
      db.select({ id: penalidade.id, contratoId: penalidade.contratoId, tipo: penalidade.tipo, prazoResposta: penalidade.prazoResposta, situacao: penalidade.situacao })
        .from(penalidade).where(and(eq(penalidade.organizacaoId, org), isNotNull(penalidade.prazoResposta), inArray(penalidade.situacao, ["sugerida", "aprovada"]))),
    ]);

    const equipePorContrato = new Map<string, string[]>();
    for (const e of equipe) equipePorContrato.set(e.contratoId, [...(equipePorContrato.get(e.contratoId) ?? []), e.usuarioId!]);
    const indPorContrato = new Map(indicadores.map((i) => [i.contratoId, Number(i.qtd)]));
    const apuradosPorMedicao = new Map(apurados.map((a) => [a.medicaoId, Number(a.qtd)]));

    const resultado: dominio.DadosTarefas = {
      contratos: contratos.map((c) => ({ ...c, equipeUsuarioIds: equipePorContrato.get(c.id) ?? [], indicadoresAtivos: indPorContrato.get(c.id) ?? 0 })),
      medicoes: medicoes.map((m) => ({ ...m, indicadoresApurados: apuradosPorMedicao.get(m.id) ?? 0 })),
      recebimentos, obrigacoes, ocorrencias, garantias, penalidades,
    };
    return resultado;
  });
  return dominio.montarTarefas(dados, { id: usuarioId, papel }, hoje);
});
