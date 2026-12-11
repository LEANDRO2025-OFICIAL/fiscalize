import { registrarEvento } from "@contratacao/db/auditoria";
import { aditivo } from "@contratacao/db/schema";
import { aditivos as dominioAditivos, hojeISO } from "@contratacao/domain";
import { validarTermo } from "@contratacao/domain/src/aditivos/termo";
import { uuidValido } from "@/lib/planejamento-controle";
import { exigirMesmaOrigem } from "@/lib/origem";
import { comContratoAditivo, listarAditivos } from "@/lib/aditivos";

type Contexto = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Contexto) {
  const { id } = await params;
  return comContratoAditivo(id, async (db, sessao, c) => {
    const aditivos = await listarAditivos(db, sessao.organizacaoId, id);
    const dataFim = dominioAditivos.ultimaAlteracaoVigencia(aditivos)?.vigenciaFim ?? c.dataFim;
    return Response.json({ aditivos, dataFim });
  });
}

export async function POST(request: Request, { params }: Contexto) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const { id } = await params;
  const corpo = await request.json().catch(() => null) as Record<string, unknown> | null;
  const simular = corpo?.acao === "simular";
  return comContratoAditivo(id, async (db, sessao, c) => {
    if (!corpo || (!simular && corpo.acao !== undefined && corpo.acao !== "registrar")) {
      return Response.json({ erro: "Ação de aditivo inválida." }, { status: 422 });
    }
    const org = sessao.organizacaoId;
    const anteriores = await listarAditivos(db, org, id);
    const propostaId = corpo.propostaId;
    const proposta = typeof propostaId === "string" && uuidValido(propostaId)
      ? anteriores.find((a) => a.id === propostaId && a.situacao === "proposto")
      : undefined;
    if (propostaId !== undefined && !proposta) {
      return Response.json({ erro: "Proposta pendente não encontrada." }, { status: 404 });
    }
    const entrada = proposta ? {
      tipo: proposta.tipo, situacao: "formalizado", justificativa: proposta.objeto,
      novaDataFim: proposta.vigenciaFim, acrescimoCentavos: proposta.acrescimoCentavos,
      supressaoCentavos: proposta.supressaoCentavos, dataAssinatura: corpo.dataAssinatura,
    } : corpo;
    const { termo, erro } = validarTermo(entrada, c.dataAssinatura, hojeISO());
    if (!termo) return Response.json({ erro }, { status: 422 });

    const numero = proposta?.numero ?? anteriores.reduce((maior, a) => Math.max(maior, a.numero), 0) + 1;
    const vigenciaAtual = dominioAditivos.ultimaAlteracaoVigencia(anteriores)?.vigenciaFim ?? c.dataFim;
    const posteriores = anteriores.filter((a) => a.id !== proposta?.id);
    const alteracao = dominioAditivos.ultimaAlteracaoVigencia([...posteriores, { ...termo, numero }]);
    const vigenciaResultante = alteracao?.vigenciaFim ?? c.dataFim;
    const reforma = dominioAditivos.reformaEfetiva(c.reformaEdificioEquipamento);
    const calculo = dominioAditivos.calcularLimiteAlteracoes({ valorInicial: c.valorGlobal, aditivos: [...posteriores, termo], reforma });
    const alerta = dominioAditivos.textoAlertaExcedido(calculo);
    const previa = JSON.stringify({ numero, vigenciaAtual, vigenciaResultante, propostaId, termo, calculo });
    if (simular) return Response.json({ numero, calculo, previa, alerta, vigenciaResultante });
    if (corpo.previa !== undefined && corpo.previa !== previa) {
      return Response.json({ erro: "Os dados mudaram. Simule novamente antes de registrar." }, { status: 409 });
    }

    const [novo] = await db.insert(aditivo).values({
      ...termo, numero, propostaId: proposta?.id ?? null, organizacaoId: org, contratoId: id, criadoPorId: sessao.usuarioId,
    }).onConflictDoNothing().returning({ id: aditivo.id });
    if (!novo) return Response.json({ erro: "A numeração mudou. Simule novamente antes de registrar." }, { status: 409 });

    await registrarEvento({
      organizacaoId: org, tipo: "aditivo", entidade: "aditivo", entidadeId: novo.id, atorId: sessao.usuarioId,
      payload: { contratoId: id, numero, propostaId: proposta?.id ?? null, ...termo },
    }, db);
    return Response.json({ id: novo.id, numero, alerta, calculo, vigenciaResultante }, { status: 201 });
  }, !simular);
}
