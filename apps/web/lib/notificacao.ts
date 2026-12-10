import { and, eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { contrato, ocorrencia, penalidade, usuario } from "@contratacao/db/schema";
import { notificacao } from "@contratacao/domain";

export type AlvoNotificacao = { tipo: "ocorrencia" | "penalidade"; id: string };

/** Retorna null se o contrato ou o item não pertencerem ao contrato e ao órgão da sessão. */
export async function carregarMinutaNotificacao(contratoId: string, org: string, alvo: AlvoNotificacao) {
  return comOrganizacao(org, async (db) => {
    const [c] = await db.select().from(contrato).where(and(eq(contrato.id, contratoId), eq(contrato.organizacaoId, org)));
    if (!c) return null;
    const [fiscal] = c.fiscalId ? await db.select({ nome: usuario.nome }).from(usuario)
      .where(and(eq(usuario.id, c.fiscalId), eq(usuario.organizacaoId, org))) : [];
    const comum = { contrato: { numero: c.numero, objeto: c.objeto }, fornecedor: { nome: c.fornecedorNome }, fiscal: fiscal ?? null };

    if (alvo.tipo === "ocorrencia") {
      const [o] = await db.select().from(ocorrencia).where(and(
        eq(ocorrencia.id, alvo.id), eq(ocorrencia.contratoId, contratoId), eq(ocorrencia.organizacaoId, org),
      ));
      if (!o) return null;
      return notificacao.gerarMinutaNotificacao({
        ...comum,
        ocorrencia: { tipo: o.tipo, gravidade: o.gravidade, descricao: o.descricao, criadoEm: o.criadoEm.toISOString() },
        prazoResposta: o.prazo,
      });
    }
    const [p] = await db.select().from(penalidade).where(and(
      eq(penalidade.id, alvo.id), eq(penalidade.contratoId, contratoId), eq(penalidade.organizacaoId, org),
    ));
    if (!p) return null;
    return notificacao.gerarMinutaNotificacao({
      ...comum,
      penalidade: {
        tipo: p.tipo, justificativa: p.justificativa, baseLegal: p.baseLegal, contraditorio: p.contraditorio,
        criadoEm: p.criadoEm.toISOString(),
      },
      prazoResposta: p.prazoResposta,
    });
  });
}
