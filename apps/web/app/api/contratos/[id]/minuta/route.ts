import { and, desc, eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { contrato, designacao, documentosPreparatorios, itemContratado, licitacao, obrigacao, organizacao, usuario } from "@contratacao/db/schema";
import { planejamento } from "@contratacao/domain";
import { documentoParaDocx } from "@contratacao/domain/src/planejamento/docx";
import { formatarCnpj } from "@/lib/formatar";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";

const PODE_EMITIR = ["administrador", "controlador", "fiscal", "leitor"];

async function carregarDados(org: string, id: string): Promise<planejamento.DadosMinutaContrato | null> {
  return comOrganizacao(org, async (tx) => {
    const [linha] = await tx
      .select({
        contrato,
        orgaoNome: organizacao.nome,
        licitacaoNumero: licitacao.numero,
        tr: { secoes: documentosPreparatorios.secoes },
      })
      .from(contrato)
      .innerJoin(organizacao, eq(organizacao.id, contrato.organizacaoId))
      .leftJoin(licitacao, and(eq(licitacao.organizacaoId, org), eq(licitacao.id, contrato.licitacaoId)))
      .leftJoin(documentosPreparatorios, and(
        eq(documentosPreparatorios.orgaoId, org),
        eq(documentosPreparatorios.processoId, contrato.processoPreparatorioId),
        eq(documentosPreparatorios.tipo, "tr"),
      ))
      .where(and(eq(contrato.organizacaoId, org), eq(contrato.id, id)));
    if (!linha) return null;

    const [itens, obrigacoes, [designacaoAtiva]] = await Promise.all([
      tx.select({
        descricao: itemContratado.descricao,
        unidadeMedida: itemContratado.unidadeMedida,
        quantidadeTotal: itemContratado.quantidadeTotal,
        valorUnitario: itemContratado.valorUnitario,
      }).from(itemContratado)
        .where(and(eq(itemContratado.organizacaoId, org), eq(itemContratado.contratoId, id)))
        .orderBy(itemContratado.ordem, itemContratado.criadoEm, itemContratado.id),
      tx.select({ descricao: obrigacao.descricao, prazoDias: obrigacao.prazoDias, dataLimite: obrigacao.dataLimite })
        .from(obrigacao).where(and(eq(obrigacao.organizacaoId, org), eq(obrigacao.contratoId, id)))
        .orderBy(obrigacao.criadoEm, obrigacao.id),
      tx.select({ fiscalNome: usuario.nome, portaria: designacao.portaria })
        .from(designacao)
        .leftJoin(usuario, and(eq(usuario.organizacaoId, org), eq(usuario.id, designacao.fiscalId)))
        .where(and(eq(designacao.organizacaoId, org), eq(designacao.contratoId, id), eq(designacao.ativo, "sim")))
        .orderBy(desc(designacao.dataInicio), desc(designacao.criadoEm), desc(designacao.id)).limit(1),
    ]);
    const c = linha.contrato;
    const [fiscalCadastrado] = !designacaoAtiva && c.fiscalId
      ? await tx.select({ nome: usuario.nome }).from(usuario).where(and(eq(usuario.organizacaoId, org), eq(usuario.id, c.fiscalId)))
      : [];

    return {
      orgaoNome: linha.orgaoNome,
      licitacaoNumero: linha.licitacaoNumero,
      numero: c.numero,
      fornecedorNome: c.fornecedorNome,
      fornecedorCnpj: formatarCnpj(c.fornecedorCnpj),
      objeto: c.objeto,
      dataAssinatura: c.dataAssinatura,
      dataFim: c.dataFim,
      valorGlobal: c.valorGlobal,
      itens,
      obrigacoes,
      fiscalizacao: designacaoAtiva ?? { fiscalNome: fiscalCadastrado?.nome ?? null, portaria: null },
      tr: linha.tr,
    };
  });
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const sessao = await getSessao();
  if (!PODE_EMITIR.includes(sessao.papel)) return new Response("Acesso negado.", { status: 403 });

  const { id } = await params;
  if (!uuidValido(id)) return new Response("Contrato não encontrado.", { status: 404 });
  const dados = await carregarDados(sessao.organizacaoId, id);
  if (!dados) return new Response("Contrato não encontrado.", { status: 404 });

  const documento = planejamento.gerarMinutaContrato(dados);
  const word = new URL(request.url).searchParams.get("formato") === "docx";
  const corpo = word
    ? Uint8Array.from(documentoParaDocx(documento))
    : new TextEncoder().encode(planejamento.documentoParaMarkdown(documento));
  const extensao = word ? "docx" : "md";

  return new Response(corpo, {
    headers: {
      "Content-Type": word ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="minuta-contrato-${id.slice(0, 8)}.${extensao}"`,
      "Content-Length": String(corpo.byteLength),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
