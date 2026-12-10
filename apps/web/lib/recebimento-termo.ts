import { and, eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { contrato, medicao, recebimento } from "@contratacao/db/schema";
import { recebimentoTermo } from "@contratacao/domain";

/** Retorna null se o recebimento não pertencer ao contrato e ao órgão da sessão. */
export async function carregarTermoRecebimento(
  contratoId: string, recebimentoId: string, org: string, tipo: recebimentoTermo.TipoTermoRecebimento,
) {
  return comOrganizacao(org, async (db) => {
    const [c] = await db.select().from(contrato).where(and(eq(contrato.id, contratoId), eq(contrato.organizacaoId, org)));
    if (!c) return null;
    const [r] = await db.select().from(recebimento).where(and(
      eq(recebimento.id, recebimentoId), eq(recebimento.contratoId, contratoId), eq(recebimento.organizacaoId, org),
    ));
    if (!r) return null;
    const [m] = r.medicaoId ? await db.select({ numero: medicao.numero, competencia: medicao.competencia }).from(medicao)
      .where(and(eq(medicao.id, r.medicaoId), eq(medicao.contratoId, contratoId), eq(medicao.organizacaoId, org))) : [];
    return recebimentoTermo.gerarMinutaTermoRecebimento({
      tipo,
      contrato: { numero: c.numero, objeto: c.objeto },
      fornecedor: { nome: c.fornecedorNome },
      recebimento: { data: r.data, situacao: r.situacao, parecer: r.parecer },
      medicao: m ?? null,
    });
  });
}
