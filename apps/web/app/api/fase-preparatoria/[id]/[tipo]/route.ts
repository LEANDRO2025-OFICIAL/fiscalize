import { and, eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { documentosPreparatorios, licitacao, processosPreparatorios } from "@contratacao/db/schema";
import { planejamento } from "@contratacao/domain";
import { documentoParaDocx } from "@contratacao/domain/src/planejamento/docx";
import { documentoSalvo, nomeArquivoMarkdown, trConcluidoParaEdital } from "@/lib/fase-preparatoria";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";

async function carregarEdital(orgaoId: string, id: string) {
  const [linha] = await comOrganizacao(orgaoId, (tx) => tx
    .select({
      tr: documentosPreparatorios,
      licitacao: {
        numero: licitacao.numero, objeto: licitacao.objeto, modalidade: licitacao.modalidade,
        criterio: licitacao.criterio, valorEstimado: licitacao.valorEstimado,
        dataAbertura: licitacao.dataAbertura, dataEncerramento: licitacao.dataEncerramento,
      },
      objeto: processosPreparatorios.objeto,
      revisao: processosPreparatorios.revisao,
    })
    .from(processosPreparatorios)
    .leftJoin(documentosPreparatorios, and(
      eq(documentosPreparatorios.orgaoId, processosPreparatorios.orgaoId),
      eq(documentosPreparatorios.processoId, processosPreparatorios.id),
      eq(documentosPreparatorios.tipo, "tr"),
    ))
    .leftJoin(licitacao, and(
      eq(licitacao.organizacaoId, processosPreparatorios.orgaoId),
      eq(licitacao.id, processosPreparatorios.licitacaoId),
    ))
    .where(and(eq(processosPreparatorios.orgaoId, orgaoId), eq(processosPreparatorios.id, id))));
  if (!linha) return new Response("Documento não encontrado.", { status: 404 });
  if (!trConcluidoParaEdital(linha.tr, linha.revisao)) {
    return new Response("Conclua o Termo de Referência (TR) antes de baixar a minuta de edital.", { status: 409 });
  }
  if (!linha.licitacao) {
    return new Response("Vincule uma licitação ao processo antes de baixar a minuta de edital.", { status: 409 });
  }
  return { documento: planejamento.gerarMinutaEdital(documentoSalvo(linha.tr), linha.licitacao), objeto: linha.objeto };
}

// Baixa o ETP, o TR ou a minuta de edital do processo em Markdown ou Word.
export async function GET(request: Request, { params }: { params: Promise<{ id: string; tipo: string }> }) {
  const sessao = await getSessao();
  if (sessao.papel === "fornecedor") return new Response("Acesso negado.", { status: 403 });
  const { id, tipo } = await params;
  if (!uuidValido(id) || (tipo !== "etp" && tipo !== "tr" && tipo !== "edital")) return new Response("Documento não encontrado.", { status: 404 });

  const orgaoId = sessao.organizacaoId;
  const linha = tipo === "edital" ? await carregarEdital(orgaoId, id) : await carregarDocumentoSalvo(orgaoId, id, tipo);
  if (linha instanceof Response) return linha;

  const word = new URL(request.url).searchParams.get("formato") === "docx";
  const corpo = word
    ? Uint8Array.from(documentoParaDocx(linha.documento))
    : new TextEncoder().encode(planejamento.documentoParaMarkdown(linha.documento));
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

async function carregarDocumentoSalvo(orgaoId: string, id: string, tipo: "etp" | "tr") {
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
  return { documento: documentoSalvo(linha.documento), objeto: linha.objeto };
}
