import { exigirMesmaOrigem } from "@/lib/origem";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { registrarEvento } from "@contratacao/db/auditoria";
import { feriado } from "@contratacao/db/schema";
import { PODE_GERIR_FERIADOS } from "@/lib/feriados";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const { id } = await params;
  const sessao = await getSessao();
  if (!PODE_GERIR_FERIADOS.includes(sessao.papel)) return NextResponse.json({ erro: "Só o administrador remove feriados." }, { status: 403 });
  if (!uuidValido(id)) return NextResponse.json({ erro: "Feriado inválido." }, { status: 422 });
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const [removido] = await db.delete(feriado).where(and(eq(feriado.id, id), eq(feriado.organizacaoId, sessao.organizacaoId))).returning({ id: feriado.id, data: feriado.data, descricao: feriado.descricao });
    if (!removido) return NextResponse.json({ erro: "Feriado não encontrado." }, { status: 404 });
    await registrarEvento({ organizacaoId: sessao.organizacaoId, tipo: "exclusao", entidade: "feriado", entidadeId: id, atorId: sessao.usuarioId, payload: { data: removido.data, descricao: removido.descricao } }, db);
    return NextResponse.json({ ok: true });
  });
}
