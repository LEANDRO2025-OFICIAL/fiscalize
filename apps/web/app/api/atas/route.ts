import { comOrganizacao } from "@contratacao/db/client";
import { registrarEvento } from "@contratacao/db/auditoria";
import { ataRegistroPreco } from "@contratacao/db/schema";
import { comAcessoAtas, filtrarAtas, listarAtas, recusaAta } from "@/lib/atas";
import { registro, validarAta } from "@/lib/ata-validacao";
import { exigirMesmaOrigem } from "@/lib/origem";

export async function GET(request: Request) {
  const filtros = new URL(request.url).searchParams;
  return comAcessoAtas((s) => comOrganizacao(s.organizacaoId, async (db) => {
    const atas = filtrarAtas(await listarAtas(db, s.organizacaoId), filtros.get("q"), filtros.get("situacao"));
    return Response.json({ atas });
  }));
}

export async function POST(request: Request) {
  const negado = exigirMesmaOrigem(request);
  if (negado) return negado;
  return comAcessoAtas(async (s) => {
    const entrada = validarAta(registro(await request.json().catch(() => null)));
    if (!entrada) return recusaAta("Confira o número, o ano, o fornecedor, o CNPJ e as datas da ata.");
    return comOrganizacao(s.organizacaoId, async (db) => {
      const [ata] = await db.insert(ataRegistroPreco).values({ ...entrada, organizacaoId: s.organizacaoId, criadoPor: s.usuarioId })
        .returning({ id: ataRegistroPreco.id });
      await registrarEvento({ organizacaoId: s.organizacaoId, atorId: s.usuarioId, tipo: "criacao",
        entidade: "ata_registro_preco", entidadeId: ata!.id,
        payload: { numero: entrada.numero, ano: entrada.ano, situacao: entrada.situacao, vigenciaFim: entrada.vigenciaFim, prorrogadaAte: entrada.prorrogadaAte } }, db);
      return Response.json(ata, { status: 201 });
    });
  }, "cadastro");
}
