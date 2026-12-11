import { and, eq } from "drizzle-orm";
import { comOrganizacao, type Tx } from "@contratacao/db/client";
import { aditivo, contrato } from "@contratacao/db/schema";
import { aditivos } from "@contratacao/domain";
import { exigirFiscalDesignado } from "@/lib/designacao";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao, type Sessao } from "@/lib/sessao";

export const PODE_GERIR_ADITIVOS = ["administrador", "controlador", "fiscal"];

export async function comContratoAditivo(
  id: string,
  executar: (db: Tx, sessao: Sessao, registro: typeof contrato.$inferSelect) => Promise<Response>,
  gravar = false,
) {
  const sessao = await getSessao();
  if (!PODE_GERIR_ADITIVOS.includes(sessao.papel)) {
    return Response.json({ erro: "Sem permissão para gerir aditivos." }, { status: 403 });
  }
  const naoEncontrado = () => Response.json({ erro: "Contrato não encontrado." }, { status: 404 });
  if (!uuidValido(id)) return naoEncontrado();
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const consulta = db.select().from(contrato)
      .where(and(eq(contrato.id, id), eq(contrato.organizacaoId, sessao.organizacaoId)));
    // Serializa a numeração e o cálculo do acumulado para gravações do mesmo contrato.
    const [registro] = await (gravar ? consulta.for("update") : consulta);
    if (!registro) return naoEncontrado();
    const negado = await exigirFiscalDesignado(db, sessao, id, true);
    return negado ?? executar(db, sessao, registro);
  });
}

export async function listarAditivos(db: Tx, org: string, id: string, historico = false) {
  const registros = await db.select().from(aditivo)
    .where(and(eq(aditivo.organizacaoId, org), eq(aditivo.contratoId, id)))
    .orderBy(aditivo.numero, aditivo.criadoEm, aditivo.id);
  return historico ? registros : aditivos.termosAtuais(registros);
}
