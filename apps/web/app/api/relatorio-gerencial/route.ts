import { gestao, planejamento } from "@contratacao/domain";
import { documentoParaDocx } from "@contratacao/domain/src/planejamento/docx";
import { carregarRelatorioGerencial } from "@/lib/relatorio-gerencial";
import { getSessao } from "@/lib/sessao";

// Mesmo critério das demais rotas do órgão (agenda, exportação): só o fornecedor fica de fora.
const PODE_EMITIR = ["administrador", "controlador", "fiscal", "leitor"];

export async function GET(request: Request) {
  const sessao = await getSessao();
  if (!PODE_EMITIR.includes(sessao.papel)) return Response.json({ erro: "Sem permissão para emitir o relatório." }, { status: 403 });

  const consulta = new URL(request.url).searchParams;
  const competencia = consulta.get("competencia") ?? new Date().toISOString().slice(0, 7);
  const formato = consulta.get("formato") ?? "docx";
  if (!gestao.competenciaValida(competencia)) return Response.json({ erro: "Informe uma competência válida (AAAA-MM)." }, { status: 422 });
  if (formato !== "md" && formato !== "docx") return Response.json({ erro: "Informe o formato md ou docx." }, { status: 422 });

  const documento = await carregarRelatorioGerencial(sessao.organizacaoId, sessao.papel, competencia);
  const word = formato === "docx";
  const corpo = word
    ? Uint8Array.from(documentoParaDocx(documento))
    : new TextEncoder().encode(planejamento.documentoParaMarkdown(documento));
  return new Response(corpo, {
    headers: {
      "Content-Type": word ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "text/markdown; charset=utf-8",
      "Content-Length": String(corpo.byteLength),
      "Content-Disposition": `attachment; filename="relatorio-gerencial-${competencia}.${formato}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
