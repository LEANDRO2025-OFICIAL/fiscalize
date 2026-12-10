import { exigirMesmaOrigem } from "@/lib/origem";
import { NextResponse } from "next/server";
import { comOrganizacao } from "@contratacao/db/client";
import { registrarEvento } from "@contratacao/db/auditoria";
import { feriado } from "@contratacao/db/schema";
import { VIOLACAO_UNICIDADE, erroDoBanco } from "@/lib/erro-banco";
import { PODE_GERIR_FERIADOS, listarFeriados, validarFeriado } from "@/lib/feriados";
import { getSessao } from "@/lib/sessao";

export async function GET() {
  const sessao = await getSessao();
  return comOrganizacao(sessao.organizacaoId, async (db) => NextResponse.json({ feriados: await listarFeriados(db, sessao.organizacaoId) }));
}

export async function POST(request: Request) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_GERIR_FERIADOS.includes(sessao.papel)) return NextResponse.json({ erro: "Só o administrador cadastra feriados." }, { status: 403 });
  const v = validarFeriado((await request.json().catch(() => null)) as Record<string, unknown> | null);
  if (!v.ok) return NextResponse.json({ erro: v.erro }, { status: 422 });
  try {
    return await comOrganizacao(sessao.organizacaoId, async (db) => {
      const [novo] = await db.insert(feriado).values({ organizacaoId: sessao.organizacaoId, data: v.data, descricao: v.descricao }).returning({ id: feriado.id });
      await registrarEvento({ organizacaoId: sessao.organizacaoId, tipo: "criacao", entidade: "feriado", entidadeId: novo!.id, atorId: sessao.usuarioId, payload: { data: v.data, descricao: v.descricao } }, db);
      return NextResponse.json({ id: novo!.id }, { status: 201 });
    });
  } catch (erro) {
    if (erroDoBanco(erro).codigo === VIOLACAO_UNICIDADE) return NextResponse.json({ erro: "Já existe um feriado cadastrado nessa data." }, { status: 409 });
    throw erro;
  }
}
