import { registrarEvento } from "@contratacao/db/auditoria";
import { LIMITES_PLANILHA } from "@contratacao/domain/src/orcamento-obra";
import { registro, validarItem } from "@/lib/ata-validacao";
import { comAta, inserirItensAta, recusaAta } from "@/lib/atas";
import { exigirMesmaOrigem } from "@/lib/origem";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const negado = exigirMesmaOrigem(request);
  if (negado) return negado;
  const { id } = await params;
  return comAta(id, async (db, s, ata) => {
    if (ata.situacao === "cancelada") return recusaAta("A ata está cancelada.", 409);
    const corpo = registro(await request.json().catch(() => null));
    const lote = corpo?.itens ?? [corpo];
    if (!Array.isArray(lote) || !lote.length || lote.length > LIMITES_PLANILHA.linhas) return recusaAta("Informe de 1 a 100 itens.");
    const itens = lote.map(validarItem);
    if (itens.some((i) => i === null) || new Set(itens.map((i) => i?.numeroItem)).size !== itens.length) {
      return recusaAta("Confira a numeração, as descrições, as unidades, as quantidades e os preços dos itens.");
    }
    const inseridos = await inserirItensAta(db, ata.id, itens.filter((i) => i !== null));
    await registrarEvento({ organizacaoId: s.organizacaoId, atorId: s.usuarioId, tipo: "criacao",
      entidade: "ata_item", entidadeId: ata.id, payload: { itens: inseridos.map((i) => i.id) } }, db);
    return Response.json({ itens: inseridos }, { status: 201 });
  }, "cadastro");
}
