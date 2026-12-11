import { and, eq, inArray } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { contrato, designacao, eventoAuditoria, medicao, ocorrencia, penalidade, recebimento, usuario } from "@contratacao/db/schema";
import { aditivos, linhaTempo, hojeISO } from "@contratacao/domain";

import { formatarData } from "@/lib/formatar";
import { listarAditivos } from "@/lib/aditivos";

type EventoLinha = linhaTempo.EventoLinha;

// Dia civil em São Paulo (AAAA-MM-DD), para que um registro noturno não caia no dia seguinte por causa do UTC.
const dia = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

const medicaoRotulo = { rascunho: "rascunho", submetida: "submetida", aprovada: "aprovada", rejeitada: "rejeitada" } as const;
const recebimentoRotulo = { pendente: "pendente", conforme: "conforme", divergente: "divergente" } as const;

export interface LinhaTempoContrato {
  contrato: { id: string; numero: string; objeto: string };
  grupos: linhaTempo.GrupoLinha[];
}

// Eventos do contrato do órgão da sessão (RLS + filtro explícito por organização). Retorna null se o contrato não existir.
// Auditoria: apenas tipo e data (nunca o payload); omitida para o papel fornecedor.
export async function carregarLinhaTempo(organizacaoId: string, contratoId: string, papel: string, hoje = hojeISO()): Promise<LinhaTempoContrato | null> {
  return comOrganizacao(organizacaoId, async (db) => {
    const [c] = await db.select().from(contrato).where(and(eq(contrato.id, contratoId), eq(contrato.organizacaoId, organizacaoId)));
    if (!c) return null;
    const por = <T extends { organizacaoId: unknown; contratoId: unknown }>(t: T) => and(eq(t.contratoId as never, contratoId), eq(t.organizacaoId as never, organizacaoId));
    const [adits, meds, recs, ocs, pens, desigs] = await Promise.all([
      listarAditivos(db, organizacaoId, contratoId, true),
      db.select().from(medicao).where(por(medicao)),
      db.select().from(recebimento).where(por(recebimento)),
      db.select().from(ocorrencia).where(por(ocorrencia)),
      db.select().from(penalidade).where(por(penalidade)),
      db.select({ d: designacao, nome: usuario.nome }).from(designacao).leftJoin(usuario, eq(usuario.id, designacao.fiscalId)).where(por(designacao)),
    ]);
    const base = `/contratos/${c.id}`;
    const alteracao = aditivos.ultimaAlteracaoVigencia(adits);
    const ev: EventoLinha[] = [
      { tipo: "assinatura", data: c.dataAssinatura, titulo: "Assinatura do contrato", detalhe: `Contrato ${c.numero}` },
      { tipo: "vigencia", data: alteracao?.vigenciaFim ?? c.dataFim, titulo: "Fim da vigência",
        ...(alteracao ? { detalhe: `Vigência alterada pelo aditivo nº ${alteracao.numero}`, href: `${base}/aditivos#aditivo-${alteracao.id}` } : {}) },
    ];
    for (const a of adits) {
      const situacao = a.situacao === "proposto" ? "Proposto" : a.situacao === "formalizado" ? "Formalizado" : a.dataPublicacao ? "Publicado" : "Registrado";
      ev.push({
        tipo: "aditivo", data: a.dataAssinatura ?? dia(a.criadoEm),
        titulo: `Aditivo ${a.numero}: ${aditivos.ROTULOS_TIPO_ADITIVO[a.tipo] ?? a.tipo}`,
        detalhe: a.vigenciaFim ? `${situacao}. Fim da vigência indicado no termo: ${formatarData(a.vigenciaFim)}.` : situacao,
        href: `${base}/aditivos#aditivo-${a.id}`,
      });
    }
    for (const m of meds) {
      ev.push({ tipo: "medicao", data: dia(m.criadoEm), titulo: `Medição ${m.numero} registrada`, detalhe: `Competência ${m.competencia.slice(0, 7)}; situação atual: ${medicaoRotulo[m.situacao]}`, href: `/medicoes/${m.id}` });
    }
    for (const r of recs) {
      ev.push({ tipo: "recebimento", data: r.data, titulo: `Recebimento ${recebimentoRotulo[r.situacao]}`, href: `/recebimentos/${r.id}` });
    }
    for (const o of ocs) {
      ev.push({ tipo: "ocorrencia", data: dia(o.criadoEm), titulo: `Ocorrência: ${o.tipo}`, detalhe: `Gravidade ${o.gravidade}; ${o.status}`, href: "/ocorrencias" });
      if (o.resolvidaEm) ev.push({ tipo: "ocorrencia", data: dia(o.resolvidaEm), titulo: `Ocorrência resolvida: ${o.tipo}`, href: "/ocorrencias" });
    }
    for (const p of pens) {
      ev.push({ tipo: "penalidade", data: dia(p.criadoEm), titulo: `Penalidade ${p.tipo}`, detalhe: `Situação: ${p.situacao}`, href: `${base}/penalidades` });
    }
    for (const { d, nome } of desigs) {
      ev.push({ tipo: "designacao", data: d.dataInicio, titulo: `Designação de fiscal${nome ? `: ${nome}` : ""}`, detalhe: d.portaria });
      if (d.dataFim) ev.push({ tipo: "designacao", data: d.dataFim, titulo: "Fim da designação de fiscal", detalhe: d.portaria });
    }
    if (papel !== "fornecedor") {
      const ids = [c.id, ...meds.map((m) => m.id), ...adits.map((a) => a.id), ...pens.map((p) => p.id), ...desigs.map((x) => x.d.id)];
      const auds = await db.select({ tipo: eventoAuditoria.tipo, entidade: eventoAuditoria.entidade, criadoEm: eventoAuditoria.criadoEm, sequencia: eventoAuditoria.sequencia })
        .from(eventoAuditoria)
        .where(and(eq(eventoAuditoria.organizacaoId, organizacaoId), inArray(eventoAuditoria.entidadeId, ids)))
        .orderBy(eventoAuditoria.sequencia).limit(200);
      for (const a of auds) ev.push({ tipo: "auditoria", data: dia(a.criadoEm), titulo: `Registro de auditoria: ${a.tipo}`, detalhe: a.entidade, href: "/auditoria" });
    }
    return { contrato: { id: c.id, numero: c.numero, objeto: c.objeto }, grupos: linhaTempo.montarLinhaTempo(ev, hoje) };
  });
}
