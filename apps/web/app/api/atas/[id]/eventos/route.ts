import { registrarEvento } from "@contratacao/db/auditoria";
import { ataEvento } from "@contratacao/db/schema";
import { dataAta, registro, textoAta } from "@/lib/ata-validacao";
import { comAta, recusaAta } from "@/lib/atas";
import { exigirMesmaOrigem } from "@/lib/origem";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const negado = exigirMesmaOrigem(request);
  if (negado) return negado;
  const { id } = await params;

  return comAta(id, async (db, sessao, ata) => {
    const entrada = registro(await request.json().catch(() => null));
    const tipo = entrada?.tipo;
    const motivo = textoAta(entrada?.motivo, 2000);
    if (!motivo || (tipo !== "prorrogacao" && tipo !== "cancelamento")) {
      return recusaAta("Selecione a operação e informe o motivo.");
    }
    const prorrogadaAte = tipo === "prorrogacao" ? entrada?.prorrogadaAte : null;
    if (tipo === "prorrogacao" && !dataAta(prorrogadaAte)) return recusaAta("Informe uma data final válida.");
    if (ata.situacao === "cancelada") return recusaAta("A ata já está cancelada.", 409);
    if (typeof prorrogadaAte === "string" && prorrogadaAte <= (ata.prorrogadaAte ?? ata.vigenciaFim)) {
      return recusaAta("A nova data deve ser posterior ao fim da vigência atual.", 409);
    }

    const [evento] = await db.insert(ataEvento).values({
      organizacaoId: sessao.organizacaoId, ataId: ata.id, tipo,
      prorrogadaAte: typeof prorrogadaAte === "string" ? prorrogadaAte : null,
      motivo, criadoPor: sessao.usuarioId,
    }).returning({ id: ataEvento.id });
    await registrarEvento({
      organizacaoId: sessao.organizacaoId, atorId: sessao.usuarioId, tipo: "criacao", entidade: "ata_evento", entidadeId: evento!.id,
      payload: { ataId: ata.id, tipo, motivo, prorrogadaAte },
    }, db);
    return Response.json({ id: evento!.id }, { status: 201 });
  }, "cadastro");
}
