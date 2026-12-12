import { transparencia } from "@contratacao/domain";
import { CACHE_PORTAL, listarPortal } from "@/lib/transparencia";

const indisponivel = () => new Response("Portal indisponível.", { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(request: Request, { params }: { params: Promise<{ slug: string; secao: string }> }) {
  const { slug, secao } = await params;
  if (!transparencia.secaoPublica(secao)) return indisponivel();
  const { q } = transparencia.filtrosPublicos(new URL(request.url).searchParams.get("q") ?? undefined);
  const portal = await listarPortal(slug, secao, q, 0, transparencia.LIMITE_CSV + 1);
  if (!portal) return indisponivel();
  if (portal.registros.length > transparencia.LIMITE_CSV) {
    return new Response("Mais de 5.000 registros. Refine a busca para baixar o CSV.", {
      status: 422, headers: { "Cache-Control": "no-store" },
    });
  }
  return new Response(transparencia.csvPublico(transparencia.montarTabela(secao, portal.registros, true)), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${secao}.csv"`,
      "Cache-Control": CACHE_PORTAL,
    },
  });
}
