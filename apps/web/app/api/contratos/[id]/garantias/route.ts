import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { comOrganizacao } from "@contratacao/db/client";
import { registrarEvento } from "@contratacao/db/auditoria";
import { contrato, contratoGarantia, SITUACOES_GARANTIA, type ModalidadeGarantia } from "@contratacao/db/schema";
import { garantia } from "@contratacao/domain";
import { PODE_GERIR_GARANTIA, listarGarantias } from "@/lib/garantia";
import { exigirMesmaOrigem } from "@/lib/origem";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";

type Contexto = { params: Promise<{ id: string }> };
const NAO_ENCONTRADO = () => NextResponse.json({ erro: "Contrato não encontrado." }, { status: 404 });
const SEM_PERMISSAO = () => NextResponse.json({ erro: "Só o administrador e o controlador gerem a garantia contratual." }, { status: 403 });

export async function GET(_request: Request, { params }: Contexto) {
  const sessao = await getSessao();
  if (!PODE_GERIR_GARANTIA.includes(sessao.papel)) return SEM_PERMISSAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADO();
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const [c] = await db.select({ id: contrato.id }).from(contrato).where(and(eq(contrato.id, id), eq(contrato.organizacaoId, sessao.organizacaoId)));
    if (!c) return NAO_ENCONTRADO();
    return NextResponse.json({ garantias: await listarGarantias(db, sessao.organizacaoId, id) });
  });
}

export async function POST(request: Request, { params }: Contexto) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_GERIR_GARANTIA.includes(sessao.papel)) return SEM_PERMISSAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADO();
  const v = garantia.validarGarantia((await request.json().catch(() => null)) as Record<string, unknown> | null);
  if (!v.ok) return NextResponse.json({ erro: v.erro }, { status: 422 });
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const org = sessao.organizacaoId;
    const [c] = await db.select({ id: contrato.id }).from(contrato).where(and(eq(contrato.id, id), eq(contrato.organizacaoId, org)));
    if (!c) return NAO_ENCONTRADO();
    const [nova] = await db.insert(contratoGarantia).values({ organizacaoId: org, contratoId: id, modalidade: v.modalidade as ModalidadeGarantia, valorCentavos: v.valorCentavos, emissor: v.emissor, numeroDocumento: v.numeroDocumento, inicio: v.inicio, vencimento: v.vencimento }).returning({ id: contratoGarantia.id });
    await registrarEvento({ organizacaoId: org, tipo: "criacao", entidade: "contrato_garantia", entidadeId: nova!.id, atorId: sessao.usuarioId, payload: { contratoId: id, modalidade: v.modalidade, valorCentavos: v.valorCentavos, inicio: v.inicio, vencimento: v.vencimento } }, db);
    return NextResponse.json({ id: nova!.id }, { status: 201 });
  });
}

// Muda só a situação (vigente, liberada, executada). ?garantia=<id>, corpo { situacao }.
export async function PATCH(request: Request, { params }: Contexto) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_GERIR_GARANTIA.includes(sessao.papel)) return SEM_PERMISSAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADO();
  const garantiaId = new URL(request.url).searchParams.get("garantia") ?? "";
  if (!uuidValido(garantiaId)) return NextResponse.json({ erro: "Garantia inválida." }, { status: 422 });
  const corpo = (await request.json().catch(() => null)) as { situacao?: unknown } | null;
  const situacao = String(corpo?.situacao ?? "");
  if (!(SITUACOES_GARANTIA as readonly string[]).includes(situacao)) return NextResponse.json({ erro: "Situação inválida." }, { status: 422 });
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const org = sessao.organizacaoId;
    const onde = and(eq(contratoGarantia.id, garantiaId), eq(contratoGarantia.contratoId, id), eq(contratoGarantia.organizacaoId, org));
    const [antes] = await db.select({ situacao: contratoGarantia.situacao }).from(contratoGarantia).where(onde);
    if (!antes) return NextResponse.json({ erro: "Garantia não encontrada." }, { status: 404 });
    await db.update(contratoGarantia).set({ situacao: situacao as (typeof SITUACOES_GARANTIA)[number] }).where(onde);
    await registrarEvento({ organizacaoId: org, tipo: "alteracao", entidade: "contrato_garantia", entidadeId: garantiaId, atorId: sessao.usuarioId, payload: { contratoId: id, de: antes.situacao, para: situacao } }, db);
    return NextResponse.json({ ok: true });
  });
}

export async function DELETE(request: Request, { params }: Contexto) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_GERIR_GARANTIA.includes(sessao.papel)) return SEM_PERMISSAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADO();
  const garantiaId = new URL(request.url).searchParams.get("garantia") ?? "";
  if (!uuidValido(garantiaId)) return NextResponse.json({ erro: "Garantia inválida." }, { status: 422 });
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const org = sessao.organizacaoId;
    const [removida] = await db.delete(contratoGarantia)
      .where(and(eq(contratoGarantia.id, garantiaId), eq(contratoGarantia.contratoId, id), eq(contratoGarantia.organizacaoId, org)))
      .returning({ id: contratoGarantia.id, modalidade: contratoGarantia.modalidade, valorCentavos: contratoGarantia.valorCentavos });
    if (!removida) return NextResponse.json({ erro: "Garantia não encontrada." }, { status: 404 });
    await registrarEvento({ organizacaoId: org, tipo: "exclusao", entidade: "contrato_garantia", entidadeId: garantiaId, atorId: sessao.usuarioId, payload: { contratoId: id, modalidade: removida.modalidade, valorCentavos: removida.valorCentavos } }, db);
    return NextResponse.json({ ok: true });
  });
}
