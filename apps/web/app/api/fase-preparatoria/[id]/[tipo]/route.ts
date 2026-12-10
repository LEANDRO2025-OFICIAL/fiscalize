import { and, eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { documentosPreparatorios, processosPreparatorios } from "@contratacao/db/schema";
import { planejamento } from "@contratacao/domain";
import { documentoParaDocx } from "@contratacao/domain/src/planejamento/docx";
import { documentoSalvo, nomeArquivoMarkdown } from "@/lib/fase-preparatoria";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";

// Baixa o ETP ou o TR do processo em Markdown ou Word.
export async function GET(request: Request, { params }: { params: Promise<{ id: string; tipo: string }> }) {
  const sessao = await getSessao();
  if (sessao.papel === "fornecedor") return new Response("Acesso negado.", { status: 403 });
  const { id, tipo } = await params;
  if (!uuidValido(id) || (tipo !== "etp" && tipo !== "tr")) return new Response("Documento não encontrado.", { status: 404 });

  const orgaoId = sessao.organizacaoId;
  const [linha] = await comOrganizacao(orgaoId, (tx) => tx
    .select({ documento: documentosPreparatorios, objeto: processosPreparatorios.objeto })
    .from(documentosPreparatorios)
    .innerJoin(processosPreparatorios, and(
      eq(processosPreparatorios.orgaoId, documentosPreparatorios.orgaoId),
      eq(processosPreparatorios.id, documentosPreparatorios.processoId),
    ))
    .where(and(
      eq(documentosPreparatorios.orgaoId, orgaoId),
      eq(documentosPreparatorios.processoId, id),
      eq(documentosPreparatorios.tipo, tipo),
    )));
  if (!linha) return new Response("Documento não encontrado.", { status: 404 });

  const documento = documentoSalvo(linha.documento);
  const word = new URL(request.url).searchParams.get("formato") === "docx";
  const corpo = word
    ? Uint8Array.from(documentoParaDocx(documento))
    : new TextEncoder().encode(planejamento.documentoParaMarkdown(documento));
  const nomeArquivo = word ? `minuta-${tipo}-${id.slice(0, 8)}.docx` : nomeArquivoMarkdown(tipo, linha.objeto);
  return new Response(corpo, {
    headers: {
      "Content-Type": word ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "text/markdown; charset=utf-8",
      "Content-Length": String(corpo.byteLength),
      "Content-Disposition": `attachment; filename="${nomeArquivo}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
