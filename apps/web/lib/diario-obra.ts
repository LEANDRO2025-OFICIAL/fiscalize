import { and, asc, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import type { Tx } from "@contratacao/db/client";
import { contrato, diarioObra, diarioObraComplemento } from "@contratacao/db/schema";
import { gestao } from "@contratacao/domain";
import { exigirFiscalDesignado } from "@/lib/designacao";
import type { Sessao } from "@/lib/sessao";

export const PODE_USAR_DIARIO = ["administrador", "controlador", "fiscal"];
export const diarioNaoEncontrado = () => Response.json({ erro: "Diário de obra não encontrado." }, { status: 404 });

export function competenciaDiarioValida(valor: unknown): valor is string {
  return typeof valor === "string" && valor.length === 7 && gestao.competenciaValida(valor);
}

export async function acessarDiario(db: Tx, sessao: Sessao, id: string) {
  const [c] = await db.select({ numero: contrato.numero }).from(contrato).where(and(
    eq(contrato.id, id), eq(contrato.organizacaoId, sessao.organizacaoId), eq(contrato.categoria, "engenharia"),
  ));
  if (!c) return { negado: diarioNaoEncontrado() };

  const negado = await exigirFiscalDesignado(db, sessao, id, true);
  return negado ? { negado } : { contrato: c };
}

export const filtroContratoDiario = (org: string, id: string) =>
  and(eq(diarioObra.organizacaoId, org), eq(diarioObra.contratoId, id));

export function filtroMesDiario(org: string, id: string, competencia: string) {
  const inicio = `${competencia}-01`;
  return and(filtroContratoDiario(org, id), gte(diarioObra.data, inicio),
    lt(diarioObra.data, sql`${inicio}::date + interval '1 month'`));
}

export async function listarDiario(db: Tx, org: string, id: string, competencia: string) {
  const registros = await db.select().from(diarioObra).where(filtroMesDiario(org, id, competencia)).orderBy(desc(diarioObra.data));
  const complementos = registros.length ? await db.select().from(diarioObraComplemento).where(and(
    eq(diarioObraComplemento.organizacaoId, org), inArray(diarioObraComplemento.diarioId, registros.map((r) => r.id)),
  )).orderBy(asc(diarioObraComplemento.criadoEm), asc(diarioObraComplemento.id)) : [];

  const porRegistro = new Map<string, typeof complementos>();
  for (const complemento of complementos) {
    const grupo = porRegistro.get(complemento.diarioId) ?? [];
    grupo.push(complemento);
    porRegistro.set(complemento.diarioId, grupo);
  }
  return registros.map((r) => ({ ...r, complementos: porRegistro.get(r.id) ?? [] }));
}
