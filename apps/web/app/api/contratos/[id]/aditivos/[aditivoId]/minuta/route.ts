import { and, eq } from "drizzle-orm";
import { aditivo, organizacao } from "@contratacao/db/schema";
import { aditivos, planejamento } from "@contratacao/domain";
import { gerarMinutaAditivo } from "@contratacao/domain/src/aditivos/minuta";
import { documentoParaDocx } from "@contratacao/domain/src/planejamento/docx";
import { comContratoAditivo } from "@/lib/aditivos";
import { uuidValido } from "@/lib/planejamento-controle";

export async function GET(request: Request, { params }: { params: Promise<{ id: string; aditivoId: string }> }) {
  const { id, aditivoId } = await params;
  return comContratoAditivo(id, async (db, sessao, c) => {
    const naoEncontrado = () => new Response("Aditivo não encontrado.", { status: 404 });
    if (!uuidValido(aditivoId)) return naoEncontrado();
    const formato = new URL(request.url).searchParams.get("formato") ?? "md";
    if (formato !== "md" && formato !== "docx") return new Response("Formato inválido.", { status: 422 });

    const [registro] = await db.select({ aditivo, contratante: organizacao.nome }).from(aditivo)
      .innerJoin(organizacao, eq(organizacao.id, aditivo.organizacaoId))
      .where(and(eq(aditivo.id, aditivoId), eq(aditivo.contratoId, id), eq(aditivo.organizacaoId, sessao.organizacaoId)));
    if (!registro) return naoEncontrado();
    const a = registro.aditivo;
    const legado = Math.abs(aditivos.paraCentavos(a.valor));
    const documento = gerarMinutaAditivo({
      numeroContrato: c.numero, objetoContrato: c.objeto, contratada: c.fornecedorNome, contratante: registro.contratante,
      numero: a.numero, tipo: a.tipo, justificativa: a.objeto, novaDataFim: a.vigenciaFim,
      acrescimoCentavos: a.acrescimoCentavos ?? (a.tipo === "acrescimo" ? legado : 0),
      supressaoCentavos: a.supressaoCentavos ?? (a.tipo === "reducao" ? legado : 0),
    });
    const word = formato === "docx";
    const corpo = word ? Uint8Array.from(documentoParaDocx(documento)) : new TextEncoder().encode(planejamento.documentoParaMarkdown(documento));
    return new Response(corpo, {
      headers: {
        "Content-Type": word ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="minuta-termo-aditivo-${aditivoId.slice(0, 8)}.${formato}"`,
        "Content-Length": String(corpo.byteLength),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  });
}
