import { exigirMesmaOrigem } from "@/lib/origem";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { registrarEvento } from "@contratacao/db/auditoria";
import { licitacao, usuario } from "@contratacao/db/schema";
import { getSessao } from "@/lib/sessao";
import { PAPEIS_CRIAR_LICITACAO, validarLicitacao } from "@/lib/licitacao";

const PODE_CRIAR = PAPEIS_CRIAR_LICITACAO as readonly string[];
export async function GET(_request: Request) {
  const sessao = await getSessao();
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const lista = await db
      .select()
      .from(licitacao)
      .where(eq(licitacao.organizacaoId, sessao.organizacaoId))
      .orderBy(licitacao.numero);
    return NextResponse.json({ licitacoes: lista });
  });
}

export async function POST(request: Request) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    if (!PODE_CRIAR.includes(sessao.papel)) return NextResponse.json({ erro: "Sem permissão para criar licitações." }, { status: 403 });

    const b = await request.json().catch(() => null);
    const v = validarLicitacao(b);
    if (!v.ok) return NextResponse.json({ erro: v.erro }, { status: 400 });
    const { numero, objeto, modalidade, situacao, criterio, valorEstimado, dataAbertura: abertura, dataEncerramento: encerramento, edital } = v.dados;

    const org = sessao.organizacaoId;
    const [dup] = await db.select({ id: licitacao.id }).from(licitacao).where(and(eq(licitacao.organizacaoId, org), eq(licitacao.numero, numero)));
    if (dup) return NextResponse.json({ erro: `Já existe a licitação ${numero}.`, id: dup.id }, { status: 409 });

    const [novo] = await db.insert(licitacao).values({
      organizacaoId: org, numero, objeto, modalidade, situacao, criterio,
      valorEstimado,
      dataAbertura: abertura, dataEncerramento: encerramento, edital,
      criadoPorId: sessao.usuarioId,
    } as any).returning({ id: licitacao.id });

    await registrarEvento({ organizacaoId: org, tipo: "criacao", entidade: "licitacao", entidadeId: novo!.id, atorId: sessao.usuarioId, payload: { numero, objeto, modalidade, situacao, criterio } }, db);

    return NextResponse.json({ id: novo!.id }, { status: 201 });
  });
}
