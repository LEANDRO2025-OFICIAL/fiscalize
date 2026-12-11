import { and, desc, eq, sql } from "drizzle-orm";
import { type Tx, comOrganizacao } from "@contratacao/db/client";
import { contrato, contratoReajuste, medicao } from "@contratacao/db/schema";
import { aditivos } from "@contratacao/domain";
import { listarAditivos } from "@/lib/aditivos";
import { exigirFiscalDesignado } from "@/lib/designacao";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao, type Sessao } from "@/lib/sessao";

export const PODE_GERIR_REAJUSTE = ["administrador", "controlador", "fiscal"];

export async function comContratoReajuste(
  id: string,
  executar: (db: Tx, sessao: Sessao, registro: typeof contrato.$inferSelect) => Promise<Response>,
  gravar = false,
) {
  const sessao = await getSessao();
  if (!PODE_GERIR_REAJUSTE.includes(sessao.papel)) return Response.json({ erro: "Sem permissão para gerir reajustes." }, { status: 403 });
  const naoEncontrado = () => Response.json({ erro: "Contrato não encontrado." }, { status: 404 });
  if (!uuidValido(id)) return naoEncontrado();
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const consulta = db.select().from(contrato)
      .where(and(eq(contrato.id, id), eq(contrato.organizacaoId, sessao.organizacaoId)));
    const [registro] = await (gravar ? consulta.for("update") : consulta);
    if (!registro) return naoEncontrado();
    const negado = await exigirFiscalDesignado(db, sessao, id, true);
    if (negado) return negado;
    const termos = await listarAditivos(db, sessao.organizacaoId, id);
    const dataFim = aditivos.ultimaAlteracaoVigencia(termos)?.vigenciaFim ?? registro.dataFim;
    return executar(db, sessao, { ...registro, dataFim });
  });
}

export function listarReajustes(db: Tx, org: string, id: string) {
  return db.select().from(contratoReajuste)
    .where(and(eq(contratoReajuste.organizacaoId, org), eq(contratoReajuste.contratoId, id)))
    .orderBy(desc(contratoReajuste.criadoEm), desc(contratoReajuste.id));
}

export async function carregarValoresReajuste(db: Tx, org: string, c: typeof contrato.$inferSelect) {
  // A glosa reduz o pagamento, porém não devolve o serviço já medido ao saldo a executar.
  const [valores] = await db.select({
    global: sql<string>`(${contrato.valorGlobal} * 100)::bigint::text`,
    saldo: sql<string>`greatest(0, (${contrato.valorGlobal} - coalesce(sum(${medicao.valorBruto}), 0)) * 100)::bigint::text`,
  }).from(contrato)
    .leftJoin(medicao, and(
      eq(medicao.organizacaoId, org), eq(medicao.contratoId, contrato.id), eq(medicao.situacao, "aprovada"),
    ))
    .where(and(eq(contrato.organizacaoId, org), eq(contrato.id, c.id)))
    .groupBy(contrato.id);
  return { valorGlobalCentavos: Number(valores?.global), saldoCentavos: Number(valores?.saldo) };
}
