import { and, asc, desc, eq, gte, lt, lte, isNull } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import {
  contrato, designacao, diarioObra, evidencia, itemContratado, medicao, obrigacao, ocorrencia, recebimento, usuario,
} from "@contratacao/db/schema";
import { diario, fiscalizacao, hojeISO } from "@contratacao/domain";
import { carregarChecklistEncerramento } from "@/lib/encerramento-contrato";
import { filtroMesDiario, PODE_USAR_DIARIO } from "@/lib/diario-obra";
import { fiscalPodeOperar } from "@/lib/designacao";
import type { Sessao } from "@/lib/sessao";
import { lerMemoria } from "@/lib/medicao";

export async function carregarRelatorioFiscalizacao(id: string, sessao: Sessao, competencia: string) {
  const org = sessao.organizacaoId;
  const inicio = `${competencia}-01`;
  const fim = new Date(`${inicio}T00:00:00Z`);
  fim.setUTCMonth(fim.getUTCMonth() + 1, 0);
  const ultimoDia = fim.toISOString().slice(0, 10);
  const inicioUtc = new Date(`${inicio}T00:00:00Z`);
  fim.setUTCDate(fim.getUTCDate() + 1);

  const dados = await comOrganizacao(org, async (db): Promise<fiscalizacao.DadosRelatorioFiscalizacao | null> => {
    const [c] = await db.select().from(contrato).where(and(eq(contrato.id, id), eq(contrato.organizacaoId, org)));
    if (!c) return null;

    const [medicoes, itens, recebimentos, ocorrencias, evidencias, obrigacoes, designacoes] = await Promise.all([
      db.select().from(medicao).where(and(
        eq(medicao.contratoId, id), eq(medicao.organizacaoId, org), lte(medicao.competencia, ultimoDia),
      )).orderBy(asc(medicao.numero)),
      db.select().from(itemContratado).where(and(
        eq(itemContratado.contratoId, id), eq(itemContratado.organizacaoId, org),
      )).orderBy(asc(itemContratado.ordem)),
      db.select().from(recebimento).where(and(
        eq(recebimento.contratoId, id), eq(recebimento.organizacaoId, org),
        gte(recebimento.data, inicio), lte(recebimento.data, ultimoDia),
      )).orderBy(asc(recebimento.data), asc(recebimento.criadoEm)),
      db.select().from(ocorrencia).where(and(
        eq(ocorrencia.contratoId, id), eq(ocorrencia.organizacaoId, org),
        gte(ocorrencia.criadoEm, inicioUtc), lt(ocorrencia.criadoEm, fim),
      )).orderBy(asc(ocorrencia.criadoEm)),
      db.select({
        nomeArquivo: evidencia.nomeArquivo, tipo: evidencia.tipo, sha256: evidencia.sha256, criadoEm: evidencia.criadoEm,
      }).from(evidencia).where(and(
        eq(evidencia.contratoId, id), eq(evidencia.organizacaoId, org), isNull(evidencia.diarioObraId),
        gte(evidencia.criadoEm, inicioUtc), lt(evidencia.criadoEm, fim),
      )).orderBy(asc(evidencia.criadoEm)),
      db.select().from(obrigacao).where(and(
        eq(obrigacao.contratoId, id), eq(obrigacao.organizacaoId, org),
      )).orderBy(asc(obrigacao.criadoEm)),
      db.select().from(designacao).where(and(
        eq(designacao.contratoId, id), eq(designacao.organizacaoId, org),
      )).orderBy(desc(designacao.dataInicio), desc(designacao.criadoEm)),
    ]);

    // A troca de fiscal registra o início da nova designação como fim da anterior.
    const designada = designacoes.find((d) => d.dataInicio <= ultimoDia && (!d.dataFim || d.dataFim > inicio));
    const fiscalId = designada?.fiscalId ?? (designacoes.length === 0 ? c.fiscalId : null);
    const [fiscal] = fiscalId ? await db.select({ nome: usuario.nome }).from(usuario)
      .where(and(eq(usuario.id, fiscalId), eq(usuario.organizacaoId, org))) : [];

    const checklist = competencia === c.dataFim.slice(0, 7)
      ? await carregarChecklistEncerramento(db, org, c, { obrigacoesPendentes: obrigacoes.length })
      : undefined;

    const podeVerDiario = c.categoria === "engenharia" && PODE_USAR_DIARIO.includes(sessao.papel)
      && (sessao.papel !== "fiscal" || await fiscalPodeOperar(db, org, sessao.usuarioId, id, true));
    const registros = podeVerDiario ? await db.select({
      data: diarioObra.data, clima: diarioObra.clima, efetivoProprio: diarioObra.efetivoProprio,
      efetivoTerceiros: diarioObra.efetivoTerceiros,
    }).from(diarioObra).where(filtroMesDiario(org, id, competencia)) : [];
    const resumoDiario = diario.resumirMes(registros, competencia);

    return {
      competencia,
      ...(resumoDiario ? { resumoDiario } : {}),
      ...(checklist ? { checklist } : {}),
      dataReferencia: hojeISO(),
      contrato: { numero: c.numero, objeto: c.objeto, fornecedorNome: c.fornecedorNome, valorGlobal: Number(c.valorGlobal) },
      fiscal: fiscal ? { nome: fiscal.nome, portaria: designada?.portaria ?? null } : null,
      medicoes: medicoes.map((m) => {
        const memoria = m.competencia.startsWith(competencia) ? lerMemoria(m.memoriaCalculo) : null;
        const linhas = Array.isArray(memoria?.linhas) && memoria.linhas.every((l) =>
          typeof l?.descricao === "string" && Number.isFinite(l.subtotal),
        ) ? memoria.linhas : [];
        return {
          numero: m.numero,
          competencia: m.competencia,
          situacao: m.situacao,
          valorBruto: Number(m.valorBruto),
          valorGlosa: Number(m.valorGlosa),
          valorLiquido: Number(m.valorLiquido),
          linhas,
          glosas: Array.isArray(memoria?.glosas) ? memoria.glosas.filter((g) =>
            typeof g?.motivo === "string" && Number.isFinite(g.valor),
          ) : [],
        };
      }),
      itens: itens.map((i) => ({
        descricao: i.descricao, quantidade: Number(i.quantidadeTotal), valorUnitario: Number(i.valorUnitario),
      })),
      recebimentos,
      ocorrencias: ocorrencias.map((o) => ({ ...o, criadoEm: o.criadoEm.toISOString() })),
      evidencias: evidencias.map((e) => ({ ...e, criadoEm: e.criadoEm.toISOString() })),
      obrigacoes: obrigacoes.map((o) => ({ ...o, criadoEm: o.criadoEm.toISOString() })),
    };
  });

  return dados ? fiscalizacao.gerarRelatorioFiscalizacao(dados) : null;
}
