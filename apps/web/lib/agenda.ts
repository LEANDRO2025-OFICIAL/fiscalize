import { and, eq, inArray, isNotNull, ne } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import {
  aditivo, contrato, contratoGarantia, itensPlano, obrigacao, ocorrencia, penalidade, planosContratacao, recomendacoesControle,
} from "@contratacao/db/schema";
import { aditivos, type agenda, hojeISO, reajuste } from "@contratacao/domain";

import { buscarPrazosDasAtas } from "@/lib/ata-agenda";
import { formatarData } from "@/lib/formatar";

type PrazoAgenda = agenda.PrazoAgenda;

// Prazos do órgão da sessão (RLS por organização). Garantia entra só se vigente. Fora da agenda: determinações atendidas,
// contratos encerrados, obrigações sem data, ocorrências resolvidas e penalidades encerradas.
export async function buscarPrazosAgenda(organizacaoId: string, hoje = hojeISO()): Promise<PrazoAgenda[]> {
  return comOrganizacao(organizacaoId, async (db) => {
    const [contratos, obrigacoes, determinacoes, itens, ocorrencias, penalidades, garantias, termos, prazosAtas] = await Promise.all([
      db.select({ id: contrato.id, numero: contrato.numero, objeto: contrato.objeto, dataFim: contrato.dataFim, situacao: contrato.situacao, dataBase: contrato.dataBaseOrcamento })
        .from(contrato).where(eq(contrato.organizacaoId, organizacaoId)),
      db.select({ id: obrigacao.id, contratoId: obrigacao.contratoId, descricao: obrigacao.descricao, dataLimite: obrigacao.dataLimite })
        .from(obrigacao).where(and(eq(obrigacao.organizacaoId, organizacaoId), isNotNull(obrigacao.dataLimite))),
      db.select({ id: recomendacoesControle.id, origem: recomendacoesControle.origem, numero: recomendacoesControle.numero, tema: recomendacoesControle.tema, prazo: recomendacoesControle.prazo })
        .from(recomendacoesControle).where(and(eq(recomendacoesControle.orgaoId, organizacaoId), ne(recomendacoesControle.situacao, "atendida"))),
      db.select({ id: itensPlano.id, objeto: itensPlano.objeto, prazo: itensPlano.prazo, exercicioId: planosContratacao.exercicioId })
        .from(itensPlano)
        .innerJoin(planosContratacao, and(eq(planosContratacao.orgaoId, itensPlano.orgaoId), eq(planosContratacao.id, itensPlano.planoId)))
        .where(and(eq(itensPlano.orgaoId, organizacaoId), isNotNull(itensPlano.prazo))),
      db.select({ id: ocorrencia.id, contratoId: ocorrencia.contratoId, tipo: ocorrencia.tipo, descricao: ocorrencia.descricao, prazo: ocorrencia.prazo })
        .from(ocorrencia).where(and(eq(ocorrencia.organizacaoId, organizacaoId), isNotNull(ocorrencia.prazo), ne(ocorrencia.status, "resolvida"))),
      db.select({ id: penalidade.id, contratoId: penalidade.contratoId, tipo: penalidade.tipo, prazoResposta: penalidade.prazoResposta })
        .from(penalidade).where(and(eq(penalidade.organizacaoId, organizacaoId), isNotNull(penalidade.prazoResposta), inArray(penalidade.situacao, ["sugerida", "aprovada"]))),
      db.select({ id: contratoGarantia.id, contratoId: contratoGarantia.contratoId, vencimento: contratoGarantia.vencimento })
        .from(contratoGarantia).where(and(eq(contratoGarantia.organizacaoId, organizacaoId), eq(contratoGarantia.situacao, "vigente"))),
      db.select({
        id: aditivo.id, contratoId: aditivo.contratoId, numero: aditivo.numero, situacao: aditivo.situacao,
        dataAssinatura: aditivo.dataAssinatura, dataPublicacao: aditivo.dataPublicacao, vigenciaFim: aditivo.vigenciaFim, criadoEm: aditivo.criadoEm,
      }).from(aditivo).where(eq(aditivo.organizacaoId, organizacaoId)).orderBy(aditivo.numero, aditivo.criadoEm, aditivo.id),
      buscarPrazosDasAtas(db, organizacaoId, hoje),
    ]);

    const numero = new Map(contratos.map((c) => [c.id, c.numero]));
    const rotuloContrato = (id: string) => `contrato ${numero.get(id) ?? ""}`.trim();
    const curto = (t: string) => (t.length > 80 ? `${t.slice(0, 77)}...` : t);
    const prazos: PrazoAgenda[] = [...prazosAtas];

    const termosPorContrato = new Map<string, typeof termos>();
    for (const termo of termos) {
      const grupo = termosPorContrato.get(termo.contratoId);
      if (grupo) grupo.push(termo);
      else termosPorContrato.set(termo.contratoId, [termo]);
    }
    for (const c of contratos) {
      if (c.situacao === "encerrado") continue;
      const termosDoContrato = termosPorContrato.get(c.id) ?? [];
      const alteracao = aditivos.ultimaAlteracaoVigencia(termosDoContrato, hoje);
      const dataFim = alteracao?.vigenciaFim ?? c.dataFim;
      const base = `/contratos/${c.id}`;
      const titulo = `Fim da vigência do contrato ${c.numero}`;
      prazos.push({
        origem: "contrato", id: c.id, contratoId: c.id, data: dataFim,
        titulo: alteracao ? `${titulo} (aditivo nº ${alteracao.numero}): ${curto(c.objeto)}` : `${titulo}: ${curto(c.objeto)}`,
        href: alteracao ? `${base}/aditivos#aditivo-${alteracao.id}` : base,
      });
      for (const termo of termosDoContrato) {
        const data = termo.situacao === null
          ? termo.dataAssinatura ?? hojeISO(termo.criadoEm)
          : hojeISO(termo.criadoEm);
        const situacao = termo.situacao === "proposto" ? "proposto" : termo.situacao === "formalizado" ? "formalizado" : "registrado";
        const vigencia = termo.vigenciaFim ? `. Fim da vigência indicado no termo: ${formatarData(termo.vigenciaFim)}` : "";
        prazos.push({
          origem: "aditivo", id: termo.id, contratoId: c.id, data,
          titulo: `Registro do aditivo nº ${termo.numero} ${situacao} no contrato ${c.numero}${vigencia}`,
          href: `${base}/aditivos#aditivo-${termo.id}`,
        });
      }
      if (c.situacao === "vigente" && c.dataBase && hoje <= dataFim) {
        const data = reajuste.anualidadeCompletada(c.dataBase, hoje);
        if (data) prazos.push({
          origem: "reajuste", id: `${c.id}-${data}`, contratoId: c.id, data,
          titulo: `Anualidade de reajuste completada no contrato ${c.numero}`, href: `/contratos/${c.id}#reajuste`,
        });
      }
    }
    const encerrados = new Set(contratos.filter((c) => c.situacao === "encerrado").map((c) => c.id));
    for (const o of obrigacoes) {
      if (encerrados.has(o.contratoId)) continue;
      prazos.push({ origem: "obrigacao", id: o.id, titulo: `${curto(o.descricao)} (${rotuloContrato(o.contratoId)})`, data: o.dataLimite!, href: `/contratos/${o.contratoId}`, contratoId: o.contratoId });
    }
    for (const d of determinacoes) {
      prazos.push({ origem: "determinacao", id: d.id, titulo: `${d.origem} ${d.numero}: ${curto(d.tema)}`, data: d.prazo, href: `/determinacoes/${d.id}` });
    }
    for (const i of itens) {
      prazos.push({ origem: "pca", id: i.id, titulo: `Item do plano de contratações: ${curto(i.objeto)}`, data: i.prazo!, href: `/planejamento/${i.exercicioId}` });
    }
    for (const o of ocorrencias) {
      prazos.push({ origem: "ocorrencia", id: o.id, titulo: `Ocorrência (${o.tipo}) em ${rotuloContrato(o.contratoId)}: ${curto(o.descricao)}`, data: o.prazo!, href: "/ocorrencias", contratoId: o.contratoId });
    }
    for (const p of penalidades) {
      prazos.push({ origem: "penalidade", id: p.id, titulo: `Prazo de resposta da penalidade (${p.tipo}) em ${rotuloContrato(p.contratoId)}`, data: p.prazoResposta!, href: `/contratos/${p.contratoId}/penalidades`, contratoId: p.contratoId });
    }
    for (const g of garantias) {
      if (encerrados.has(g.contratoId)) continue;
      prazos.push({ origem: "garantia", id: g.id, titulo: `Vencimento da garantia contratual (${rotuloContrato(g.contratoId)})`, data: g.vencimento, href: `/contratos/${g.contratoId}#garantia`, contratoId: g.contratoId });
    }
    return prazos;
  });
}
