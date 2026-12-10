import { planejamento } from "@contratacao/domain";
import { documentoParaDocx } from "@contratacao/domain/src/planejamento/docx";
import { registrarEvento } from "@contratacao/db/auditoria";
import { uuidValido } from "@/lib/planejamento-controle";
import { carregarMinutaPortaria } from "@/lib/portaria";
import { getSessao } from "@/lib/sessao";

const PODE_EMITIR = ["administrador", "controlador", "fiscal", "leitor"];

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const sessao = await getSessao();
  if (!PODE_EMITIR.includes(sessao.papel)) return Response.json({ erro: "Sem permissão para emitir a minuta." }, { status: 403 });

  const { id } = await params;
  if (!uuidValido(id)) return Response.json({ erro: "Contrato não encontrado." }, { status: 404 });

  const formato = new URL(request.url).searchParams.get("formato");
  if (formato !== "md" && formato !== "docx") {
    return Response.json({ erro: "Informe o formato md ou docx." }, { status: 422 });
  }

  const documento = await carregarMinutaPortaria(id, sessao.organizacaoId);
  if (!documento) return Response.json({ erro: "Contrato não encontrado." }, { status: 404 });

  await registrarEvento({
    organizacaoId: sessao.organizacaoId,
    tipo: "criacao",
    entidade: "portaria",
    entidadeId: id,
    atorId: sessao.usuarioId,
    payload: { contratoId: id, formato },
  });

  const word = formato === "docx";
  const corpo = word
    ? Uint8Array.from(documentoParaDocx(documento))
    : new TextEncoder().encode(planejamento.documentoParaMarkdown(documento));
  return new Response(corpo, {
    headers: {
      "Content-Type": word ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "text/markdown; charset=utf-8",
      "Content-Length": String(corpo.byteLength),
      "Content-Disposition": `attachment; filename="portaria-designacao-${id.slice(0, 8)}.${formato}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
