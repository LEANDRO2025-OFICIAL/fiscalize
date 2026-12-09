import { and, eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { documentosPreparatorios, processosPreparatorios } from "@contratacao/db/schema";
import { planejamento } from "@contratacao/domain";
import { documentoSalvo, nomeArquivoMarkdown } from "@/lib/fase-preparatoria";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";

// Baixa o ETP ou o TR do processo em Markdown.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; tipo: string }> }) {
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

  const corpo = new TextEncoder().encode(planejamento.documentoParaMarkdown(documentoSalvo(linha.documento)));
  return new Response(corpo, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Length": String(corpo.byteLength),
      "Content-Disposition": `attachment; filename="${nomeArquivoMarkdown(tipo, linha.objeto)}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
