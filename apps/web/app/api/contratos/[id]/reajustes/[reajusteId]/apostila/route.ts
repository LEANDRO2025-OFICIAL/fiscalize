import { and, eq } from "drizzle-orm";
import { contratoReajuste } from "@contratacao/db/schema";
import { planejamento } from "@contratacao/domain";
import { documentoParaDocx } from "@contratacao/domain/src/planejamento/docx";
import { gerarMinutaApostila } from "@contratacao/domain/src/reajuste/apostila";
import { uuidValido } from "@/lib/planejamento-controle";
import { comContratoReajuste } from "@/lib/reajuste";

export async function GET(request: Request, { params }: { params: Promise<{ id: string; reajusteId: string }> }) {
  const { id, reajusteId } = await params;
  return comContratoReajuste(id, async (db, sessao, c) => {
    const naoEncontrado = () => new Response("Reajuste não encontrado.", { status: 404 });
    if (!uuidValido(reajusteId)) return naoEncontrado();
    const formato = new URL(request.url).searchParams.get("formato") ?? "md";
    if (formato !== "md" && formato !== "docx") return new Response("Formato inválido.", { status: 422 });

    const [registro] = await db.select().from(contratoReajuste).where(and(
      eq(contratoReajuste.id, reajusteId), eq(contratoReajuste.contratoId, id),
      eq(contratoReajuste.organizacaoId, sessao.organizacaoId),
    ));
    if (!registro) return naoEncontrado();
    const documento = gerarMinutaApostila({ ...registro, numeroContrato: c.numero, objeto: c.objeto, contratada: c.fornecedorNome });
    const word = formato === "docx";
    const corpo = word ? Uint8Array.from(documentoParaDocx(documento)) : new TextEncoder().encode(planejamento.documentoParaMarkdown(documento));

    return new Response(corpo, {
      headers: {
        "Content-Type": word ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="minuta-apostila-${reajusteId.slice(0, 8)}.${formato}"`,
        "Content-Length": String(corpo.byteLength),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  });
}
