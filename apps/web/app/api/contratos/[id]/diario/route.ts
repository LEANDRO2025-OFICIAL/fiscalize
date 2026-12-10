import { and, eq } from "drizzle-orm";
import { registrarEvento } from "@contratacao/db/auditoria";
import { comOrganizacao } from "@contratacao/db/client";
import { diarioObra } from "@contratacao/db/schema";
import { diario, hojeISO } from "@contratacao/domain";
import {
  acessarDiario, competenciaDiarioValida, diarioNaoEncontrado, filtroContratoDiario, listarDiario, PODE_USAR_DIARIO,
} from "@/lib/diario-obra";
import { exigirMesmaOrigem } from "@/lib/origem";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";

type Contexto = { params: Promise<{ id: string }> };
const semPermissao = () => Response.json({ erro: "Sem permissão para acessar o diário de obra." }, { status: 403 });

export async function GET(request: Request, { params }: Contexto) {
  const sessao = await getSessao();
  if (!PODE_USAR_DIARIO.includes(sessao.papel)) return semPermissao();
  const { id } = await params;
  if (!uuidValido(id)) return diarioNaoEncontrado();
  const competencia = new URL(request.url).searchParams.get("competencia") ?? hojeISO().slice(0, 7);
  if (!competenciaDiarioValida(competencia)) {
    return Response.json({ erro: "Informe uma competência válida (AAAA-MM)." }, { status: 422 });
  }

  const org = sessao.organizacaoId;
  return comOrganizacao(org, async (db) => {
    const acesso = await acessarDiario(db, sessao, id);
    if (acesso.negado) return acesso.negado;
    const registros = await listarDiario(db, org, id, competencia);
    return Response.json({ competencia, registros, resumo: diario.resumirMes(registros, competencia) });
  });
}

export async function POST(request: Request, { params }: Contexto) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_USAR_DIARIO.includes(sessao.papel)) return semPermissao();
  const { id } = await params;
  if (!uuidValido(id)) return diarioNaoEncontrado();

  const corpo = await request.json().catch(() => null) as { diarioId?: unknown } | null;
  const diarioId = corpo?.diarioId;
  if (diarioId !== undefined && (typeof diarioId !== "string" || !uuidValido(diarioId))) return diarioNaoEncontrado();
  const validacao = diario.validarRegistro(corpo);
  if (!validacao.ok) return Response.json({ erro: validacao.erro }, { status: 422 });

  const org = sessao.organizacaoId;
  const { data, ...campos } = validacao.valor;
  return comOrganizacao(org, async (db) => {
    const acesso = await acessarDiario(db, sessao, id);
    if (acesso.negado) return acesso.negado;

    let registro;
    if (diarioId) {
      const filtro = and(filtroContratoDiario(org, id), eq(diarioObra.id, diarioId), eq(diarioObra.data, data));
      // O gatilho do banco cancela a atualização expirada mesmo após espera concorrente pela linha.
      [registro] = await db.update(diarioObra).set(campos).where(filtro).returning();
      if (!registro) {
        const [existente] = await db.select({ id: diarioObra.id }).from(diarioObra).where(filtro);
        if (!existente) return diarioNaoEncontrado();
        return Response.json({ erro: "O prazo de edição de 48 horas terminou. Adicione um complemento." }, { status: 409 });
      }
    } else {
      [registro] = await db.insert(diarioObra).values({
        ...campos, data, organizacaoId: org, contratoId: id, autorId: sessao.usuarioId,
      }).onConflictDoNothing({ target: [diarioObra.contratoId, diarioObra.data] }).returning();
      if (!registro) {
        return Response.json({ erro: "Já existe um registro nesta data. Abra o registro para editar ou complementar." }, { status: 409 });
      }
    }

    await registrarEvento({
      organizacaoId: org, tipo: diarioId ? "alteracao" : "criacao", entidade: "diario_obra",
      entidadeId: registro.id, atorId: sessao.usuarioId, payload: { contratoId: id, data },
    }, db);
    return Response.json({ registro }, { status: diarioId ? 200 : 201 });
  });
}
