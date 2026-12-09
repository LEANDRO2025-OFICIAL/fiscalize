import { Readable } from "node:stream";
import { and, eq } from "drizzle-orm";
import { sha256Stream } from "@contratacao/audit";
import { comOrganizacao } from "@contratacao/db/client";
import { evidenciasControle } from "@contratacao/db/schema";
import { lerArquivo } from "@/lib/armazenamento";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const sessao = await getSessao();
  if (sessao.papel === "fornecedor") return new Response("Acesso negado.", { status: 403 });
  const { id } = await params;
  if (!uuidValido(id)) return new Response("Evidência não encontrada.", { status: 404 });

  const [evidencia] = await comOrganizacao(sessao.organizacaoId, (tx) => tx.select().from(evidenciasControle)
    .where(and(eq(evidenciasControle.id, id), eq(evidenciasControle.orgaoId, sessao.organizacaoId))));
  if (!evidencia || evidencia.arquivo !== `${sessao.organizacaoId}/${evidencia.hash}`) {
    return new Response("Evidência não encontrada.", { status: 404 });
  }

  let bytes: Buffer;
  try {
    bytes = await lerArquivo(evidencia.arquivo);
  } catch {
    return new Response("Arquivo indisponível.", { status: 404 });
  }
  if (await sha256Stream(Readable.from([bytes])) !== evidencia.hash) {
    return new Response("O arquivo não corresponde ao hash registrado.", { status: 409 });
  }

  const nome = encodeURIComponent(evidencia.nomeArquivo).replace(/['()*]/g, (c) =>
    `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": evidencia.tipoMime ?? "application/octet-stream",
      "Content-Length": String(bytes.byteLength),
      "Content-Disposition": `attachment; filename*=UTF-8''${nome}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
