import { and, eq, isNull } from "drizzle-orm";
import { registrarEvento } from "@contratacao/db/auditoria";
import { comOrganizacao, type Tx } from "@contratacao/db/client";
import { contrato, pagamentoOrdem } from "@contratacao/db/schema";
import { pagamentos } from "@contratacao/domain";
import { registro, textoAta } from "@/lib/ata-validacao";
import { exigirMesmaOrigem } from "@/lib/origem";
import { carregarFilaPagamentos, medicoesParaAteste, podeGerirPagamentos, travarPagamentos } from "@/lib/pagamentos";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao, type Sessao } from "@/lib/sessao";

const recusa = (erro: string, status = 422) => Response.json({ erro }, { status });
const semPermissao = () => recusa("Sem permissão para gerir pagamentos.", 403);

export async function GET() {
  const sessao = await getSessao();
  if (!podeGerirPagamentos(sessao.papel)) return semPermissao();
  return comOrganizacao(sessao.organizacaoId, async (db) =>
    Response.json({ fila: await carregarFilaPagamentos(db, sessao.organizacaoId) }));
}

async function atestar(db: Tx, sessao: Sessao, medicaoId: string, notaFiscal: string, categoria: pagamentos.Categoria | undefined, fonteInformada: string | null) {
  const [medicao] = await medicoesParaAteste(db, sessao.organizacaoId, medicaoId);
  if (!medicao) return recusa("Medição aprovada disponível para ateste não encontrada.", 404);

  if (fonteInformada && medicao.fonteRecurso && fonteInformada !== medicao.fonteRecurso) {
    return recusa("A fonte do contrato já foi definida. Atualize a página e confira a fonte antes do ateste.", 409);
  }
  const fonteRecursoContrato = medicao.fonteRecurso ?? fonteInformada;

  const [lancamento] = await db.insert(pagamentoOrdem).values({
    organizacaoId: sessao.organizacaoId, criadoPor: sessao.usuarioId, medicaoId, notaFiscal,
    contratoId: medicao.contratoId, fonteRecurso: fonteRecursoContrato,
    categoria: categoria ?? pagamentos.categoriaDoContrato(medicao.categoriaContrato), exigivelEm: new Date(),
  }).onConflictDoNothing({ target: pagamentoOrdem.medicaoId }).returning();
  if (!lancamento) return recusa("Esta medição já tem nota fiscal atestada.", 409);

  if (fonteInformada && medicao.fonteRecurso === null) {
    await db.update(contrato).set({ fonteRecurso: fonteInformada }).where(and(
      eq(contrato.id, medicao.contratoId), eq(contrato.organizacaoId, sessao.organizacaoId), isNull(contrato.fonteRecurso),
    ));
  }

  const { id, contratoId, fonteRecurso, categoria: categoriaLancamento, exigivelEm } = lancamento;
  await registrarEvento({
    organizacaoId: sessao.organizacaoId, atorId: sessao.usuarioId, tipo: "criacao", entidade: "pagamento_ordem", entidadeId: id,
    payload: { acao: "ateste", contratoId, medicaoId, notaFiscal, fonteRecurso, categoria: categoriaLancamento, exigivelEm: exigivelEm.toISOString(), fonteDefinidaNoContrato: !!fonteInformada && medicao.fonteRecurso === null },
  }, db);
  return Response.json({ id }, { status: 201 });
}

export async function POST(request: Request) {
  const negado = exigirMesmaOrigem(request);
  if (negado) return negado;
  const sessao = await getSessao();
  if (!podeGerirPagamentos(sessao.papel)) return semPermissao();

  const dados = registro(await request.json().catch(() => null));
  if (!dados) return recusa("Confira os dados enviados.");
  const org = sessao.organizacaoId;

  if (dados.acao === "atestar") {
    const { medicaoId, categoria } = dados;
    const notaFiscal = textoAta(dados.notaFiscal, 120);
    const fonte = typeof dados.fonteRecurso === "string" ? dados.fonteRecurso.trim() : dados.fonteRecurso;
    const fonteInformada = textoAta(fonte, 120);
    if (fonte != null && fonte !== "" && !fonteInformada) return recusa("Informe uma fonte de recurso de até 120 caracteres.");
    if (typeof medicaoId !== "string" || !uuidValido(medicaoId) || !notaFiscal
      || (categoria !== undefined && (typeof categoria !== "string" || !Object.hasOwn(pagamentos.categorias, categoria)))) {
      return recusa("Informe a medição, o número da nota fiscal e uma categoria válida.");
    }
    return comOrganizacao(org, async (db) => {
      await travarPagamentos(db, org);
      return atestar(db, sessao, medicaoId, notaFiscal, categoria as pagamentos.Categoria | undefined, fonteInformada);
    });
  }

  const { id } = dados;
  if ((dados.acao !== undefined && dados.acao !== "pagar") || typeof id !== "string" || !uuidValido(id)) {
    return recusa("Informe o lançamento a pagar.");
  }

  return comOrganizacao(org, async (db) => {
    await travarPagamentos(db, org);
    const agora = new Date();
    const fila = await carregarFilaPagamentos(db, org, agora);
    const item = fila.flatMap((g) => g.itens).find((l) => l.id === id.toLowerCase());
    if (!item) return recusa("Lançamento não encontrado.", 404);
    if (item.posicao === null) return recusa("O pagamento já foi registrado.", 409);
    const quebraOrdem = item.posicao > 1;
    const justificativaQuebra = quebraOrdem ? textoAta(dados.justificativaQuebra, 2000) : null;
    if (quebraOrdem && (!justificativaQuebra || [...justificativaQuebra].length < pagamentos.MINIMO_JUSTIFICATIVA)) {
      return recusa("Para pagar fora da ordem, informe a justificativa com pelo menos 30 caracteres.");
    }

    const [alterado] = await db.update(pagamentoOrdem).set({ pagoEm: agora, quebraOrdem, justificativaQuebra })
      .where(and(eq(pagamentoOrdem.id, item.id), eq(pagamentoOrdem.organizacaoId, org), isNull(pagamentoOrdem.pagoEm)))
      .returning({ id: pagamentoOrdem.id });
    if (!alterado) return recusa("O pagamento já foi registrado.", 409);

    await registrarEvento({ organizacaoId: org, atorId: sessao.usuarioId, tipo: "alteracao", entidade: "pagamento_ordem", entidadeId: item.id,
      payload: { acao: "pagamento", contratoId: item.contratoId, medicaoId: item.medicaoId, pagoEm: agora.toISOString(), quebraOrdem, justificativaQuebra } }, db);
    return Response.json({ id: item.id });
  });
}
