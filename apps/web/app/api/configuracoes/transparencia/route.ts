import { and, eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { registrarEvento } from "@contratacao/db/auditoria";
import { organizacao } from "@contratacao/db/schema";
import { transparencia } from "@contratacao/domain";
import { exigirMesmaOrigem } from "@/lib/origem";
import { getSessao } from "@/lib/sessao";
import { erroDoBanco, VIOLACAO_UNICIDADE } from "@/lib/erro-banco";

export async function POST(request: Request) {
  const negada = exigirMesmaOrigem(request);
  if (negada) return negada;
  const sessao = await getSessao();
  if (sessao.papel !== "administrador") return Response.json({ erro: "Só o administrador pode configurar o portal." }, { status: 403 });
  const dados = await request.json().catch(() => null);
  const slug = transparencia.validarSlugPublico(dados?.slug);
  if (slug === undefined) {
    return Response.json({ erro: "Use um endereço disponível de 3 a 40 caracteres com letras minúsculas, números e hífen." }, { status: 422 });
  }

  try {
    return await comOrganizacao(sessao.organizacaoId, async (db) => {
      const filtro = and(eq(organizacao.id, sessao.organizacaoId), eq(organizacao.tipo, "orgao"));
      const [orgao] = await db.select({ slug: organizacao.slugPublico }).from(organizacao).where(filtro).for("update");
      if (!orgao) return Response.json({ erro: "Órgão indisponível." }, { status: 404 });
      if (orgao.slug !== slug) {
        await db.update(organizacao).set({ slugPublico: slug }).where(filtro);
        await registrarEvento({
          organizacaoId: sessao.organizacaoId, tipo: "alteracao", entidade: "portal_transparencia",
          entidadeId: sessao.organizacaoId, atorId: sessao.usuarioId, payload: { anterior: orgao.slug, atual: slug },
        }, db);
      }
      return Response.json({ slug });
    });
  } catch (erro) {
    const falha = erroDoBanco(erro);
    if (falha.codigo === VIOLACAO_UNICIDADE && falha.restricao === "organizacao_slug_publico_uq") {
      return Response.json({ erro: "Este endereço já está em uso." }, { status: 409 });
    }
    throw erro;
  }
}
