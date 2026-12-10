import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { comOrganizacao } from "@contratacao/db/client";
import { registrarEvento } from "@contratacao/db/auditoria";
import { contratoIndicador, medicao, medicaoIndicador } from "@contratacao/db/schema";
import { PODE_APURAR_IMR, carregarApuracao } from "@/lib/imr";
import { exigirMesmaOrigem } from "@/lib/origem";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";
import { exigirFiscalDesignado } from "@/lib/designacao";

type Contexto = { params: Promise<{ id: string }> };
const NAO_ENCONTRADA = () => NextResponse.json({ erro: "Medição não encontrada." }, { status: 404 });
const SEM_PERMISSAO = () => NextResponse.json({ erro: "Sem permissão para apurar indicadores." }, { status: 403 });
const APROVADA = () => NextResponse.json({ erro: "A medição já foi aprovada: a apuração não pode mais ser alterada." }, { status: 409 });

export async function GET(_request: Request, { params }: Contexto) {
  const sessao = await getSessao();
  if (!PODE_APURAR_IMR.includes(sessao.papel)) return SEM_PERMISSAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADA();
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const [m] = await db.select({ contratoId: medicao.contratoId, valorBruto: medicao.valorBruto }).from(medicao).where(and(eq(medicao.id, id), eq(medicao.organizacaoId, sessao.organizacaoId)));
    if (!m) return NAO_ENCONTRADA();
    return NextResponse.json(await carregarApuracao(db, sessao.organizacaoId, id, m.contratoId, m.valorBruto));
  });
}

// Lança ou corrige a apuração de um indicador na medição: { indicadorId, percentualAtendido, observacao? }.
export async function PUT(request: Request, { params }: Contexto) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_APURAR_IMR.includes(sessao.papel)) return SEM_PERMISSAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADA();
  const b = (await request.json().catch(() => null)) as { indicadorId?: unknown; percentualAtendido?: unknown; observacao?: unknown } | null;
  const indicadorId = String(b?.indicadorId ?? "");
  if (!uuidValido(indicadorId)) return NextResponse.json({ erro: "Indicador inválido." }, { status: 422 });
  const bruto = typeof b?.percentualAtendido === "number" ? b.percentualAtendido : Number(String(b?.percentualAtendido ?? "").replace(",", "."));
  if (b?.percentualAtendido === undefined || b?.percentualAtendido === "" || b?.percentualAtendido === null || !Number.isFinite(bruto) || bruto < 0 || bruto > 100) return NextResponse.json({ erro: "O percentual atendido deve estar entre 0 e 100." }, { status: 422 });
  const percentual = (Math.round(bruto * 100) / 100).toFixed(2);
  const observacao = String(b?.observacao ?? "").trim().slice(0, 1000) || null;
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const org = sessao.organizacaoId;
    const [m] = await db.select({ contratoId: medicao.contratoId, situacao: medicao.situacao }).from(medicao).where(and(eq(medicao.id, id), eq(medicao.organizacaoId, org)));
    if (!m) return NAO_ENCONTRADA();
    const negado = await exigirFiscalDesignado(db, sessao, m.contratoId);
    if (negado) return negado;
    if (m.situacao === "aprovada") return APROVADA();
    const [ind] = await db.select({ id: contratoIndicador.id, ativo: contratoIndicador.ativo }).from(contratoIndicador).where(and(eq(contratoIndicador.id, indicadorId), eq(contratoIndicador.contratoId, m.contratoId), eq(contratoIndicador.organizacaoId, org)));
    if (!ind) return NextResponse.json({ erro: "Indicador não pertence ao contrato desta medição." }, { status: 404 });
    if (!ind.ativo) return NextResponse.json({ erro: "O indicador está desativado." }, { status: 409 });
    const [antes] = await db.select({ percentual: medicaoIndicador.percentualAtendido }).from(medicaoIndicador).where(and(eq(medicaoIndicador.medicaoId, id), eq(medicaoIndicador.indicadorId, indicadorId)));
    const [r] = await db.insert(medicaoIndicador).values({ organizacaoId: org, medicaoId: id, indicadorId, percentualAtendido: percentual, observacao })
      .onConflictDoUpdate({ target: [medicaoIndicador.medicaoId, medicaoIndicador.indicadorId], set: { percentualAtendido: percentual, observacao } }).returning({ id: medicaoIndicador.id });
    await registrarEvento({ organizacaoId: org, tipo: antes ? "alteracao" : "criacao", entidade: "medicao_indicador", entidadeId: r!.id, atorId: sessao.usuarioId, payload: { medicaoId: id, indicadorId, de: antes ? Number(antes.percentual) : null, para: Number(percentual) } }, db);
    return NextResponse.json({ id: r!.id }, { status: antes ? 200 : 201 });
  });
}

// Remove a apuração de um indicador da medição: ?indicador=<id>.
export async function DELETE(request: Request, { params }: Contexto) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_APURAR_IMR.includes(sessao.papel)) return SEM_PERMISSAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADA();
  const indicadorId = new URL(request.url).searchParams.get("indicador") ?? "";
  if (!uuidValido(indicadorId)) return NextResponse.json({ erro: "Indicador inválido." }, { status: 422 });
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const org = sessao.organizacaoId;
    const [m] = await db.select({ contratoId: medicao.contratoId, situacao: medicao.situacao }).from(medicao).where(and(eq(medicao.id, id), eq(medicao.organizacaoId, org)));
    if (!m) return NAO_ENCONTRADA();
    const negado = await exigirFiscalDesignado(db, sessao, m.contratoId);
    if (negado) return negado;
    if (m.situacao === "aprovada") return APROVADA();
    const [removida] = await db.delete(medicaoIndicador).where(and(eq(medicaoIndicador.medicaoId, id), eq(medicaoIndicador.indicadorId, indicadorId), eq(medicaoIndicador.organizacaoId, org))).returning({ id: medicaoIndicador.id, percentual: medicaoIndicador.percentualAtendido });
    if (!removida) return NextResponse.json({ erro: "Apuração não encontrada." }, { status: 404 });
    await registrarEvento({ organizacaoId: org, tipo: "exclusao", entidade: "medicao_indicador", entidadeId: removida.id, atorId: sessao.usuarioId, payload: { medicaoId: id, indicadorId, percentual: Number(removida.percentual) } }, db);
    return NextResponse.json({ ok: true });
  });
}
