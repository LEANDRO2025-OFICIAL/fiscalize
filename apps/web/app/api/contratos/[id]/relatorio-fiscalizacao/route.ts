import { planejamento } from "@contratacao/domain";
import { documentoParaDocx } from "@contratacao/domain/src/planejamento/docx";
import { uuidValido } from "@/lib/planejamento-controle";
import { carregarRelatorioFiscalizacao } from "@/lib/relatorio-fiscalizacao";
import { getSessao } from "@/lib/sessao";

const PODE_EMITIR = ["administrador", "controlador", "fiscal", "leitor"];

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const sessao = await getSessao();
  if (!PODE_EMITIR.includes(sessao.papel)) return Response.json({ erro: "Sem permissão para emitir o relatório." }, { status: 403 });

  const { id } = await params;
  if (!uuidValido(id)) return Response.json({ erro: "Contrato não encontrado." }, { status: 404 });

  const consulta = new URL(request.url).searchParams;
  const competencia = consulta.get("competencia");
  const formato = consulta.get("formato");
  if (competencia?.length !== 7 || !/^\d{4}-(0[1-9]|1[0-2])$/.test(competencia) || competencia.startsWith("0000-")) {
    return Response.json({ erro: "Informe uma competência válida (AAAA-MM)." }, { status: 422 });
  }
  if (formato !== "md" && formato !== "docx") {
    return Response.json({ erro: "Informe o formato md ou docx." }, { status: 422 });
  }

  const documento = await carregarRelatorioFiscalizacao(id, sessao.organizacaoId, competencia);
  if (!documento) return Response.json({ erro: "Contrato não encontrado." }, { status: 404 });

  const word = formato === "docx";
  const corpo = word
    ? Uint8Array.from(documentoParaDocx(documento))
    : new TextEncoder().encode(planejamento.documentoParaMarkdown(documento));
  return new Response(corpo, {
    headers: {
      "Content-Type": word ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "text/markdown; charset=utf-8",
      "Content-Length": String(corpo.byteLength),
      "Content-Disposition": `attachment; filename="relatorio-fiscalizacao-${competencia}-${id.slice(0, 8)}.${formato}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
