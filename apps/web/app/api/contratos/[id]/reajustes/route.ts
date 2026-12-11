import { and, eq } from "drizzle-orm";
import { registrarEvento } from "@contratacao/db/auditoria";
import { contrato, contratoReajuste } from "@contratacao/db/schema";
import { hojeISO, reajuste } from "@contratacao/domain";
import { exigirMesmaOrigem } from "@/lib/origem";
import { carregarValoresReajuste, comContratoReajuste, listarReajustes } from "@/lib/reajuste";

type Contexto = { params: Promise<{ id: string }> };
const invalido = (erro: string) => Response.json({ erro }, { status: 422 });

export async function GET(_request: Request, { params }: Contexto) {
  const { id } = await params;
  return comContratoReajuste(id, async (db, sessao, c) => Response.json({
    dataBase: c.dataBaseOrcamento,
    reajustes: await listarReajustes(db, sessao.organizacaoId, id),
  }));
}

export async function POST(request: Request, { params }: Contexto) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const { id } = await params;
  const corpo = await request.json().catch(() => null) as Record<string, unknown> | null;
  const simular = corpo?.acao === "simular";
  return comContratoReajuste(id, async (db, sessao, c) => {
    const org = sessao.organizacaoId;
    const hoje = hojeISO();

    if (corpo?.acao === "data_base") {
      const dataBase = corpo.dataBase;
      if (typeof dataBase !== "string" || !reajuste.dataBaseValida(dataBase) || dataBase < "0001-01-01" || dataBase > hoje) {
        return invalido("Informe uma data-base do orçamento válida, até hoje.");
      }
      if (c.dataBaseOrcamento !== dataBase) {
        await db.update(contrato).set({ dataBaseOrcamento: dataBase })
          .where(and(eq(contrato.organizacaoId, org), eq(contrato.id, id)));
        await registrarEvento({
          organizacaoId: org, tipo: "alteracao", entidade: "contrato", entidadeId: id, atorId: sessao.usuarioId,
          payload: { campo: "data_base_orcamento", de: c.dataBaseOrcamento, para: dataBase },
        }, db);
      }
      return Response.json({ dataBase });
    }

    if (!corpo || (!simular && corpo.acao !== undefined && corpo.acao !== "propor")) return invalido("Ação de reajuste inválida.");
    const valores = await carregarValoresReajuste(db, org, c);
    const resultado = reajuste.calcularReajuste({
      ...valores, dataBase: c.dataBaseOrcamento, referencia: hoje < c.dataFim ? hoje : c.dataFim,
      indice: corpo.indice, indiceInicial: corpo.indiceInicial, indiceFinal: corpo.indiceFinal,
    });
    if (!resultado.ok) return invalido(resultado.erro);
    const { calculo } = resultado;
    if (simular) return Response.json({ calculo });
    if (corpo.previa !== undefined && corpo.previa !== JSON.stringify(calculo)) {
      return Response.json({ erro: "Os dados do cálculo mudaram. Simule novamente antes de gravar." }, { status: 409 });
    }

    const [novo] = await db.insert(contratoReajuste)
      .values({ ...calculo, organizacaoId: org, contratoId: id, criadoPor: sessao.usuarioId })
      .onConflictDoNothing()
      .returning({ id: contratoReajuste.id });
    if (!novo) return Response.json({ erro: "Já existe uma proposta com este cálculo." }, { status: 409 });
    await registrarEvento({
      organizacaoId: org, tipo: "criacao", entidade: "contrato_reajuste", entidadeId: novo.id, atorId: sessao.usuarioId,
      payload: { contratoId: id, ...calculo, situacao: "proposto" },
    }, db);
    return Response.json({ id: novo.id, calculo }, { status: 201 });
  }, !simular);
}
