import { and, eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { evidencia } from "@contratacao/db/schema";
import { getSessao } from "@/lib/sessao";
import { acessarDiario, PODE_USAR_DIARIO } from "@/lib/diario-obra";
import { uuidValido } from "@/lib/planejamento-controle";
import { lerArquivo, urlTemporaria } from "@/lib/armazenamento";

const EXIBIVEL = ["application/pdf", "image/png", "image/jpeg"];

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuidValido(id)) return new Response("Não encontrado", { status: 404 });
  const sessao = await getSessao();
  return comOrganizacao(sessao.organizacaoId, async (db) => {
  const [e] = await db
    .select()
    .from(evidencia)
    .where(and(eq(evidencia.id, id), eq(evidencia.organizacaoId, sessao.organizacaoId)));
  if (!e) return new Response("Não encontrado", { status: 404 });

  if (e.diarioObraId) {
    if (!PODE_USAR_DIARIO.includes(sessao.papel)) return new Response("Sem permissão", { status: 403 });
    const acesso = await acessarDiario(db, sessao, e.contratoId);
    if (acesso.negado) return acesso.negado;
    const url = await urlTemporaria(e.chaveS3, 120, e.mime ?? undefined);
    return new Response(null, { status: 307, headers: { Location: url, "Cache-Control": "private, no-store" } });
  }

  let bytes: Buffer;
  try {
    bytes = await lerArquivo(e.chaveS3);
  } catch {
    return new Response("Arquivo indisponível", { status: 404 });
  }

  const mime = e.mime ?? "application/octet-stream";
  const disposicao = EXIBIVEL.includes(mime) ? "inline" : "attachment";
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": mime,
      "Content-Length": String(bytes.byteLength),
      "Content-Disposition": `${disposicao}; filename*=UTF-8''${encodeURIComponent(e.nomeArquivo)}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox",
      "Cache-Control": "private, max-age=0, must-revalidate",
    },
  });
  });
}
