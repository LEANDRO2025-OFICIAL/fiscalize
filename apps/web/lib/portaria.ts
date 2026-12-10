import { and, eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { contrato, usuario } from "@contratacao/db/schema";
import { portaria } from "@contratacao/domain";

/** Retorna null se o contrato não pertencer ao órgão da sessão. */
export async function carregarMinutaPortaria(contratoId: string, org: string) {
  return comOrganizacao(org, async (db) => {
    const [c] = await db.select().from(contrato).where(and(eq(contrato.id, contratoId), eq(contrato.organizacaoId, org)));
    if (!c) return null;
    const [fiscal] = c.fiscalId ? await db.select({ nome: usuario.nome }).from(usuario)
      .where(and(eq(usuario.id, c.fiscalId), eq(usuario.organizacaoId, org))) : [];
    return portaria.montarPortariaDesignacao({
      contrato: { numero: c.numero, objeto: c.objeto, dataAssinatura: c.dataAssinatura, dataFim: c.dataFim },
      contratada: { nome: c.fornecedorNome },
      fiscalCadastrado: fiscal ?? null,
    });
  });
}
