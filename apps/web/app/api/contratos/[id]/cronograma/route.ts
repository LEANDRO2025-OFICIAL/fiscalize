import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { comOrganizacao } from "@contratacao/db/client";
import { registrarEvento } from "@contratacao/db/auditoria";
import { contrato, contratoCronograma, medicao } from "@contratacao/db/schema";
import { cronograma } from "@contratacao/domain";
import { listarCronograma, PODE_GERIR_CRONOGRAMA, PODE_VER_CRONOGRAMA } from "@/lib/cronograma";
import { exigirFiscalDesignado } from "@/lib/designacao";
import { exigirMesmaOrigem } from "@/lib/origem";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";

type Contexto = { params: Promise<{ id: string }> };
const naoEncontrado = () => NextResponse.json({ erro: "Contrato não encontrado." }, { status: 404 });

export async function GET(_request: Request, { params }: Contexto) {
  const sessao = await getSessao();
  if (!PODE_VER_CRONOGRAMA.includes(sessao.papel)) {
    return NextResponse.json({ erro: "Sem permissão para consultar o cronograma." }, { status: 403 });
  }
  const { id } = await params;
  if (!uuidValido(id)) return naoEncontrado();

  const org = sessao.organizacaoId;
  return comOrganizacao(org, async (db) => {
    const [c] = await db.select({ valorGlobal: contrato.valorGlobal }).from(contrato)
      .where(and(eq(contrato.id, id), eq(contrato.organizacaoId, org)));
    if (!c) return naoEncontrado();
    const negado = await exigirFiscalDesignado(db, sessao, id);
    if (negado) return negado;

    const [previsoes, medicoes] = await Promise.all([
      listarCronograma(db, org, id),
      db.select({ competencia: medicao.competencia, situacao: medicao.situacao, valorLiquido: medicao.valorLiquido })
        .from(medicao).where(and(eq(medicao.organizacaoId, org), eq(medicao.contratoId, id), eq(medicao.situacao, "aprovada"))),
    ]);
    return NextResponse.json({ previsoes, curvaS: cronograma.compararCronograma(previsoes, medicoes, c.valorGlobal) });
  });
}

export async function PUT(request: Request, { params }: Contexto) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_GERIR_CRONOGRAMA.includes(sessao.papel)) {
    return NextResponse.json({ erro: "Só o administrador e o controlador podem editar o cronograma." }, { status: 403 });
  }
  const { id } = await params;
  if (!uuidValido(id)) return naoEncontrado();
  const corpo = await request.json().catch(() => null) as { previsoes?: unknown } | null;
  if (!Array.isArray(corpo?.previsoes)) {
    return NextResponse.json({ erro: "Informe a lista de competências do cronograma." }, { status: 422 });
  }

  const org = sessao.organizacaoId;
  return comOrganizacao(org, async (db) => {
    // Serializa substituições simultâneas, inclusive quando o cronograma ainda está vazio.
    const [c] = await db.select({ valorGlobal: contrato.valorGlobal }).from(contrato)
      .where(and(eq(contrato.id, id), eq(contrato.organizacaoId, org))).for("update");
    if (!c) return naoEncontrado();
    const validacao = cronograma.validarCronograma(corpo.previsoes, c.valorGlobal);
    if (!validacao.ok) return NextResponse.json({ erro: validacao.erro }, { status: 422 });

    await db.delete(contratoCronograma)
      .where(and(eq(contratoCronograma.organizacaoId, org), eq(contratoCronograma.contratoId, id)));
    const linhas = validacao.previsoes;
    for (let inicio = 0; inicio < linhas.length; inicio += 1000) {
      await db.insert(contratoCronograma).values(
        linhas.slice(inicio, inicio + 1000).map((linha) => ({ ...linha, contratoId: id, organizacaoId: org })),
      );
    }
    await registrarEvento({
      organizacaoId: org, tipo: "alteracao", entidade: "contrato_cronograma", entidadeId: id,
      atorId: sessao.usuarioId, payload: { contratoId: id, totalCompetencias: linhas.length },
    }, db);
    return NextResponse.json({ ok: true });
  });
}
