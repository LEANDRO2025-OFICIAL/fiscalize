import { and, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { comOrganizacao } from "@contratacao/db/client";
import { registrarEvento } from "@contratacao/db/auditoria";
import { contrato, contratoRisco } from "@contratacao/db/schema";
import { risco } from "@contratacao/domain";
import { exigirFiscalDesignado } from "@/lib/designacao";
import { PODE_GERIR_RISCO, PODE_VER_RISCO, listarRiscos } from "@/lib/riscos";
import { exigirMesmaOrigem } from "@/lib/origem";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";

type Contexto = { params: Promise<{ id: string }> };
const NAO_ENCONTRADO = () => NextResponse.json({ erro: "Contrato não encontrado." }, { status: 404 });
const SEM_PERMISSAO = () => NextResponse.json({ erro: "Sem permissão para a matriz de riscos deste contrato." }, { status: 403 });
const SO_GESTAO = () => NextResponse.json({ erro: "Só o administrador e o controlador cadastram e removem riscos." }, { status: 403 });

export async function GET(_request: Request, { params }: Contexto) {
  const sessao = await getSessao();
  if (!PODE_VER_RISCO.includes(sessao.papel)) return SEM_PERMISSAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADO();
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const [c] = await db.select({ id: contrato.id }).from(contrato).where(and(eq(contrato.id, id), eq(contrato.organizacaoId, sessao.organizacaoId)));
    if (!c) return NAO_ENCONTRADO();
    const negado = await exigirFiscalDesignado(db, sessao, id);
    if (negado) return negado;
    return NextResponse.json({ riscos: await listarRiscos(db, sessao.organizacaoId, id) });
  });
}

export async function POST(request: Request, { params }: Contexto) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_GERIR_RISCO.includes(sessao.papel)) return SO_GESTAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADO();
  const v = risco.validarRisco((await request.json().catch(() => null)) as Record<string, unknown> | null);
  if (!v.ok) return NextResponse.json({ erro: v.erro }, { status: 422 });
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const org = sessao.organizacaoId;
    const [c] = await db.select({ id: contrato.id }).from(contrato).where(and(eq(contrato.id, id), eq(contrato.organizacaoId, org)));
    if (!c) return NAO_ENCONTRADO();
    const { ok: _ok, ...dados } = v;
    const [novo] = await db.insert(contratoRisco).values({ organizacaoId: org, contratoId: id, ...dados }).returning({ id: contratoRisco.id });
    await registrarEvento({ organizacaoId: org, tipo: "criacao", entidade: "contrato_risco", entidadeId: novo!.id, atorId: sessao.usuarioId, payload: { contratoId: id, probabilidade: v.probabilidade, impacto: v.impacto, nivel: risco.nivelRisco(v.probabilidade, v.impacto), alocacao: v.alocacao } }, db);
    return NextResponse.json({ id: novo!.id }, { status: 201 });
  });
}

// Atualiza um risco. ?risco=<id>. Administrador e controlador mudam qualquer campo; o fiscal designado só situação e resposta.
export async function PATCH(request: Request, { params }: Contexto) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  const gestor = PODE_GERIR_RISCO.includes(sessao.papel);
  if (!gestor && sessao.papel !== "fiscal") return SEM_PERMISSAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADO();
  const riscoId = new URL(request.url).searchParams.get("risco") ?? "";
  if (!uuidValido(riscoId)) return NextResponse.json({ erro: "Risco inválido." }, { status: 422 });
  const v = risco.validarAtualizacao((await request.json().catch(() => null)) as Record<string, unknown> | null, !gestor);
  if (!v.ok) return NextResponse.json({ erro: v.erro }, { status: 422 });
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const org = sessao.organizacaoId;
    const negado = await exigirFiscalDesignado(db, sessao, id);
    if (negado) return negado;
    const onde = and(eq(contratoRisco.id, riscoId), eq(contratoRisco.contratoId, id), eq(contratoRisco.organizacaoId, org));
    const [antes] = await db.select({ situacao: contratoRisco.situacao, probabilidade: contratoRisco.probabilidade, impacto: contratoRisco.impacto }).from(contratoRisco).where(onde);
    if (!antes) return NextResponse.json({ erro: "Risco não encontrado." }, { status: 404 });
    await db.update(contratoRisco).set({ ...v.campos, atualizadoEm: sql`now()` }).where(onde);
    await registrarEvento({ organizacaoId: org, tipo: "alteracao", entidade: "contrato_risco", entidadeId: riscoId, atorId: sessao.usuarioId, payload: { contratoId: id, campos: Object.keys(v.campos).sort(), situacaoDe: antes.situacao, situacaoPara: v.campos.situacao ?? antes.situacao } }, db);
    return NextResponse.json({ ok: true });
  });
}

export async function DELETE(request: Request, { params }: Contexto) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_GERIR_RISCO.includes(sessao.papel)) return SO_GESTAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADO();
  const riscoId = new URL(request.url).searchParams.get("risco") ?? "";
  if (!uuidValido(riscoId)) return NextResponse.json({ erro: "Risco inválido." }, { status: 422 });
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const org = sessao.organizacaoId;
    const [removido] = await db.delete(contratoRisco)
      .where(and(eq(contratoRisco.id, riscoId), eq(contratoRisco.contratoId, id), eq(contratoRisco.organizacaoId, org)))
      .returning({ id: contratoRisco.id, probabilidade: contratoRisco.probabilidade, impacto: contratoRisco.impacto });
    if (!removido) return NextResponse.json({ erro: "Risco não encontrado." }, { status: 404 });
    await registrarEvento({ organizacaoId: org, tipo: "exclusao", entidade: "contrato_risco", entidadeId: riscoId, atorId: sessao.usuarioId, payload: { contratoId: id, probabilidade: removido.probabilidade, impacto: removido.impacto } }, db);
    return NextResponse.json({ ok: true });
  });
}
