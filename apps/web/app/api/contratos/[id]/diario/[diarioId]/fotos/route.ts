import { and, eq } from "drizzle-orm";
import { registrarEvento } from "@contratacao/db/auditoria";
import { comOrganizacao } from "@contratacao/db/client";
import { diarioObra, diarioObraComplemento, evidencia } from "@contratacao/db/schema";
import { diario } from "@contratacao/domain";
import { gravarArquivo, LIMITE_BYTES } from "@/lib/armazenamento";
import { acessarDiario, diarioNaoEncontrado, filtroContratoDiario, PODE_USAR_DIARIO } from "@/lib/diario-obra";
import { prepararFotoDiario } from "@/lib/foto-diario";
import { exigirMesmaOrigem } from "@/lib/origem";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";

const POSICOES = [1, 2, 3, 4, 5];
const prazoEncerrado = () => Response.json({ erro: "Após 48 horas, anexe a foto a um complemento." }, { status: 409 });

export async function POST(request: Request, { params }: { params: Promise<{ id: string; diarioId: string }> }) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_USAR_DIARIO.includes(sessao.papel)) {
    return Response.json({ erro: "Sem permissão para anexar fotos ao diário." }, { status: 403 });
  }
  const { id, diarioId } = await params;
  if (!uuidValido(id) || !uuidValido(diarioId)) return diarioNaoEncontrado();

  const org = sessao.organizacaoId;
  return comOrganizacao(org, async (db) => {
    const acesso = await acessarDiario(db, sessao, id);
    if (acesso.negado) return acesso.negado;
    if (Number(request.headers.get("content-length")) > LIMITE_BYTES + 64 * 1024) {
      return Response.json({ erro: "Arquivo acima do limite de 15 MB." }, { status: 422 });
    }
    const form = await request.formData().catch(() => null);
    const arquivo = form?.get("arquivo");
    const complementoId = form?.get("complementoId") ?? null;
    if (complementoId !== null && (typeof complementoId !== "string" || !uuidValido(complementoId))) {
      return diarioNaoEncontrado();
    }
    if (!(arquivo instanceof File) || form?.getAll("arquivo").length !== 1) {
      return Response.json({ erro: "Selecione uma foto por envio." }, { status: 422 });
    }
    if (arquivo.size > LIMITE_BYTES) {
      return Response.json({ erro: "Arquivo acima do limite de 15 MB." }, { status: 422 });
    }

    // Serializa uploads do mesmo registro, inclusive de complementos.
    const [registro] = await db.select({ criadoEm: diarioObra.criadoEm }).from(diarioObra)
      .where(and(filtroContratoDiario(org, id), eq(diarioObra.id, diarioId))).for("no key update");
    if (!registro) return diarioNaoEncontrado();
    if (complementoId) {
      const [complemento] = await db.select({ id: diarioObraComplemento.id }).from(diarioObraComplemento).where(and(
        eq(diarioObraComplemento.id, complementoId), eq(diarioObraComplemento.diarioId, diarioId),
        eq(diarioObraComplemento.organizacaoId, org),
      ));
      if (!complemento) return diarioNaoEncontrado();
    } else if (!diario.permiteEdicao(registro.criadoEm, new Date())) {
      return prazoEncerrado();
    }
    const fotos = await db.select({ posicao: evidencia.diarioFotoPosicao }).from(evidencia).where(and(
      eq(evidencia.organizacaoId, org), eq(evidencia.contratoId, id), eq(evidencia.diarioObraId, diarioId),
    ));
    const posicao = POSICOES.find((numero) => !fotos.some((foto) => foto.posicao === numero));
    if (!posicao) return Response.json({ erro: "O registro já tem 5 fotos, contando os complementos." }, { status: 409 });

    const foto = prepararFotoDiario(arquivo.name, Buffer.from(await arquivo.arrayBuffer()));
    if (!foto.ok) return Response.json({ erro: foto.erro }, { status: 422 });
    const { chave, sha256 } = await gravarArquivo(org, foto.bytes);
    const extensao = foto.mime === "image/jpeg" ? "jpg" : foto.mime.slice("image/".length);
    const [criada] = await db.insert(evidencia).values({
      organizacaoId: org, contratoId: id, diarioObraId: diarioId, diarioComplementoId: complementoId,
      diarioFotoPosicao: posicao, enviadoPorId: sessao.usuarioId, tipo: "foto", mime: foto.mime,
      nomeArquivo: `foto-${posicao}.${extensao}`, chaveS3: chave, sha256, tamanhoBytes: foto.bytes.length,
    }).returning({ id: evidencia.id });
    // O gatilho cobre o vencimento entre a validação inicial e a gravação no S3.
    if (!criada) return prazoEncerrado();

    await registrarEvento({
      organizacaoId: org, tipo: "evidencia", entidade: "evidencia", entidadeId: criada.id,
      atorId: sessao.usuarioId, payload: { contratoId: id, diarioId, complementoId, sha256, bytes: foto.bytes.length },
    }, db);
    return Response.json({ id: criada.id, sha256 }, { status: 201 });
  });
}
