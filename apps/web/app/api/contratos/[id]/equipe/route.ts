import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { comOrganizacao } from "@contratacao/db/client";
import { registrarEvento } from "@contratacao/db/auditoria";
import { contrato, contratoEquipe, usuario } from "@contratacao/db/schema";
import { PODE_GERIR_EQUIPE, listarEquipe, validarMembro } from "@/lib/equipe";
import { exigirMesmaOrigem } from "@/lib/origem";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";

type Contexto = { params: Promise<{ id: string }> };
const NAO_ENCONTRADO = () => NextResponse.json({ erro: "Contrato não encontrado." }, { status: 404 });
const SEM_PERMISSAO = () => NextResponse.json({ erro: "Só o administrador e o controlador gerem a equipe de fiscalização." }, { status: 403 });

export async function GET(_request: Request, { params }: Contexto) {
  const sessao = await getSessao();
  if (!PODE_GERIR_EQUIPE.includes(sessao.papel)) return SEM_PERMISSAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADO();
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const [c] = await db.select({ id: contrato.id }).from(contrato).where(and(eq(contrato.id, id), eq(contrato.organizacaoId, sessao.organizacaoId)));
    if (!c) return NAO_ENCONTRADO();
    return NextResponse.json({ equipe: await listarEquipe(db, sessao.organizacaoId, id) });
  });
}

export async function POST(request: Request, { params }: Contexto) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_GERIR_EQUIPE.includes(sessao.papel)) return SEM_PERMISSAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADO();
  const v = validarMembro((await request.json().catch(() => null)) as Record<string, unknown> | null);
  if (!v.ok) return NextResponse.json({ erro: v.erro }, { status: 422 });
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const org = sessao.organizacaoId;
    const [c] = await db.select({ id: contrato.id }).from(contrato).where(and(eq(contrato.id, id), eq(contrato.organizacaoId, org)));
    if (!c) return NAO_ENCONTRADO();
    if (v.usuarioId) {
      const [u] = await db.select({ id: usuario.id }).from(usuario).where(and(eq(usuario.id, v.usuarioId), eq(usuario.organizacaoId, org)));
      if (!u) return NextResponse.json({ erro: "Usuário não encontrado neste órgão." }, { status: 422 });
    }
    const [novo] = await db.insert(contratoEquipe).values({ organizacaoId: org, contratoId: id, funcao: v.funcao, usuarioId: v.usuarioId, nome: v.nome, matricula: v.matricula }).returning({ id: contratoEquipe.id });
    await registrarEvento({ organizacaoId: org, tipo: "criacao", entidade: "contrato_equipe", entidadeId: novo!.id, atorId: sessao.usuarioId, payload: { contratoId: id, funcao: v.funcao, nome: v.nome, matricula: v.matricula } }, db);
    return NextResponse.json({ id: novo!.id }, { status: 201 });
  });
}

export async function DELETE(request: Request, { params }: Contexto) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_GERIR_EQUIPE.includes(sessao.papel)) return SEM_PERMISSAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADO();
  const membroId = new URL(request.url).searchParams.get("membro") ?? "";
  if (!uuidValido(membroId)) return NextResponse.json({ erro: "Membro inválido." }, { status: 422 });
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const org = sessao.organizacaoId;
    const [removido] = await db.delete(contratoEquipe)
      .where(and(eq(contratoEquipe.id, membroId), eq(contratoEquipe.contratoId, id), eq(contratoEquipe.organizacaoId, org)))
      .returning({ id: contratoEquipe.id, funcao: contratoEquipe.funcao, nome: contratoEquipe.nome });
    if (!removido) return NextResponse.json({ erro: "Membro não encontrado." }, { status: 404 });
    await registrarEvento({ organizacaoId: org, tipo: "exclusao", entidade: "contrato_equipe", entidadeId: membroId, atorId: sessao.usuarioId, payload: { contratoId: id, funcao: removido.funcao, nome: removido.nome } }, db);
    return NextResponse.json({ ok: true });
  });
}
