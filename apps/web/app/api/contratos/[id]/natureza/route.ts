import { exigirMesmaOrigem } from "@/lib/origem";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { registrarEvento } from "@contratacao/db/auditoria";
import { contrato } from "@contratacao/db/schema";
import { validarNatureza } from "@/lib/natureza-contrato";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";
import { exigirFiscalDesignado } from "@/lib/designacao";

const PODE_EDITAR = ["administrador", "controlador", "fiscal"];

// Contínuo (sim, não, não informado) e reforma de edifício ou de equipamento (migração 0021).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const { id } = await params;
  const sessao = await getSessao();
  if (!PODE_EDITAR.includes(sessao.papel)) return NextResponse.json({ erro: "Sem permissão." }, { status: 403 });
  if (!uuidValido(id)) return NextResponse.json({ erro: "Contrato inválido." }, { status: 422 });
  const v = validarNatureza((await request.json().catch(() => null)) as Record<string, unknown> | null);
  if (!v.ok) return NextResponse.json({ erro: v.erro }, { status: 422 });

  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const [antes] = await db.select({ continuo: contrato.continuo, reforma: contrato.reformaEdificioEquipamento }).from(contrato).where(and(eq(contrato.id, id), eq(contrato.organizacaoId, sessao.organizacaoId)));
    if (!antes) return NextResponse.json({ erro: "Contrato não encontrado." }, { status: 404 });
    const negado = await exigirFiscalDesignado(db, sessao, id);
    if (negado) return negado;
    await db.update(contrato).set({ continuo: v.continuo, reformaEdificioEquipamento: v.reforma }).where(and(eq(contrato.id, id), eq(contrato.organizacaoId, sessao.organizacaoId)));
    await registrarEvento({
      organizacaoId: sessao.organizacaoId, tipo: "alteracao", entidade: "contrato", entidadeId: id, atorId: sessao.usuarioId,
      payload: { campo: "natureza", continuo: { de: antes.continuo, para: v.continuo }, reformaEdificioEquipamento: { de: antes.reforma, para: v.reforma } },
    }, db);
    return NextResponse.json({ ok: true });
  });
}
