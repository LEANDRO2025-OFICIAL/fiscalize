import { planejamento } from "@contratacao/domain";
import { documentoParaDocx } from "@contratacao/domain/src/planejamento/docx";
import { uuidValido } from "@/lib/planejamento-controle";
import { carregarTermoRecebimento } from "@/lib/recebimento-termo";
import { getSessao } from "@/lib/sessao";

const PODE_EMITIR = ["administrador", "controlador", "fiscal", "leitor"];

export async function GET(request: Request, { params }: { params: Promise<{ id: string; recebimentoId: string }> }) {
  const sessao = await getSessao();
  if (!PODE_EMITIR.includes(sessao.papel)) return Response.json({ erro: "Sem permissão para emitir a minuta." }, { status: 403 });

  const { id, recebimentoId } = await params;
  if (!uuidValido(id) || !uuidValido(recebimentoId)) return Response.json({ erro: "Recebimento não encontrado." }, { status: 404 });

  const consulta = new URL(request.url).searchParams;
  const tipo = consulta.get("tipo");
  if (tipo !== "provisorio" && tipo !== "definitivo") return Response.json({ erro: "Informe o tipo provisorio ou definitivo." }, { status: 422 });
  const formato = consulta.get("formato");
  if (formato !== "md" && formato !== "docx") return Response.json({ erro: "Informe o formato md ou docx." }, { status: 422 });

  const documento = await carregarTermoRecebimento(id, recebimentoId, sessao.organizacaoId, tipo);
  if (!documento) return Response.json({ erro: "Recebimento não encontrado." }, { status: 404 });

  const word = formato === "docx";
  const corpo = word
    ? Uint8Array.from(documentoParaDocx(documento))
    : new TextEncoder().encode(planejamento.documentoParaMarkdown(documento));
  return new Response(corpo, {
    headers: {
      "Content-Type": word ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "text/markdown; charset=utf-8",
      "Content-Length": String(corpo.byteLength),
      "Content-Disposition": `attachment; filename="termo-recebimento-${tipo}-${recebimentoId.slice(0, 8)}.${formato}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
