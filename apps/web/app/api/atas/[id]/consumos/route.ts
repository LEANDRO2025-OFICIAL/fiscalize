import { and, eq } from "drizzle-orm";
import { contrato } from "@contratacao/db/schema";
import { hojeISO } from "@contratacao/domain";
import { registro, validarConsumo } from "@/lib/ata-validacao";
import { buscarItensDaAta, comAta, recusaAta, registrarConsumosAta } from "@/lib/atas";
import { exigirMesmaOrigem } from "@/lib/origem";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const negado = exigirMesmaOrigem(request);
  if (negado) return negado;
  const { id } = await params;
  return comAta(id, async (db, s, ata) => {
    const entrada = validarConsumo(registro(await request.json().catch(() => null)), hojeISO());
    if (!entrada) return recusaAta("Confira o item, a quantidade, a data e o documento do consumo.");
    const [item] = await buscarItensDaAta(db, ata.id, [entrada.ataItemId]);
    if (!item) return recusaAta("Item da ata não encontrado.", 404);
    if (entrada.contratoId) {
      const [c] = await db.select({ id: contrato.id }).from(contrato)
        .where(and(eq(contrato.id, entrada.contratoId), eq(contrato.organizacaoId, s.organizacaoId)));
      if (!c) return recusaAta("Contrato não encontrado.", 404);
    }
    const [consumo] = await registrarConsumosAta(db, s, ata.id, [entrada]);
    return Response.json({ id: consumo!.id }, { status: 201 });
  }, "consumo");
}
