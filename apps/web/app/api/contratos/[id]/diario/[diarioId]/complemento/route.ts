import { and, eq } from "drizzle-orm";
import { registrarEvento } from "@contratacao/db/auditoria";
import { comOrganizacao } from "@contratacao/db/client";
import { diarioObra, diarioObraComplemento } from "@contratacao/db/schema";
import { diario } from "@contratacao/domain";
import { acessarDiario, diarioNaoEncontrado, filtroContratoDiario, PODE_USAR_DIARIO } from "@/lib/diario-obra";
import { exigirMesmaOrigem } from "@/lib/origem";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";

export async function POST(request: Request, { params }: { params: Promise<{ id: string; diarioId: string }> }) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_USAR_DIARIO.includes(sessao.papel)) {
    return Response.json({ erro: "Sem permissão para complementar o diário de obra." }, { status: 403 });
  }
  const { id, diarioId } = await params;
  if (!uuidValido(id) || !uuidValido(diarioId)) return diarioNaoEncontrado();
  const corpo = await request.json().catch(() => null) as { texto?: unknown } | null;
  const validacao = diario.validarComplemento(corpo?.texto);
  if (!validacao.ok) return Response.json({ erro: validacao.erro }, { status: 422 });

  const org = sessao.organizacaoId;
  return comOrganizacao(org, async (db) => {
    const acesso = await acessarDiario(db, sessao, id);
    if (acesso.negado) return acesso.negado;
    const [registro] = await db.select({ id: diarioObra.id }).from(diarioObra)
      .where(and(filtroContratoDiario(org, id), eq(diarioObra.id, diarioId)));
    if (!registro) return diarioNaoEncontrado();

    const [complemento] = await db.insert(diarioObraComplemento).values({
      organizacaoId: org, diarioId, texto: validacao.valor, autorId: sessao.usuarioId,
    }).returning();
    await registrarEvento({
      organizacaoId: org, tipo: "criacao", entidade: "diario_obra_complemento",
      entidadeId: complemento!.id, atorId: sessao.usuarioId, payload: { contratoId: id, diarioId },
    }, db);
    return Response.json({ complemento }, { status: 201 });
  });
}
