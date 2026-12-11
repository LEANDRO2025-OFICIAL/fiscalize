import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { registrarEvento } from "@contratacao/db/auditoria";
import { contrato, exercicios, itensPlano, medicao, planosContratacao, recomendacoesControle } from "@contratacao/db/schema";
import { agenda, atas, exportacao, hojeISO, pagamentos } from "@contratacao/domain";
import { filtrarAtas, listarAtas, rotuloVigenciaAta } from "@/lib/atas";
import { buscarPrazosAgenda } from "@/lib/agenda";
import { carregarDesempenhoFornecedores, detalharPenalidades, filtrosFornecedores } from "@/lib/fornecedores";
import { formatarCnpj } from "@/lib/formatar";
import { carregarFilaPagamentos, fonteNaoInformada, momentoPagamento, podeGerirPagamentos } from "@/lib/pagamentos";
import { getSessao } from "@/lib/sessao";

const LIMITE = 5000;
const listas = ["contratos", "medicoes", "agenda", "determinacoes", "pca", "fornecedores", "atas", "pagamentos"] as const;
type Lista = (typeof listas)[number];

const { formatarDataCsv: dt } = exportacao;
const num = (v: string | number | null | undefined) => (v === null || v === undefined || v === "" ? null : Number(v));

const rotuloContrato = { vigente: "Vigente", suspenso: "Suspenso", encerrado: "Encerrado" } as const;
const rotuloMedicao = { rascunho: "Rascunho", submetida: "Submetida", aprovada: "Aprovada", rejeitada: "Rejeitada" } as const;
const rotuloOrigemPrazo: Record<string, string> = { contrato: "Contrato", obrigacao: "Obrigação", determinacao: "Determinação", pca: "PCA", ocorrencia: "Ocorrência", penalidade: "Penalidade", garantia: "Garantia", reajuste: "Reajuste", aditivo: "Aditivo", ata_vigencia: "Vigência de ata", ata_consumo: "Consumo de ata" };
const rotuloSituacaoPrazo: Record<string, string> = { vencido: "Vencido", hoje: "Vence hoje", "7dias": "Em 7 dias", "30dias": "Em 30 dias", futuro: "Depois de 30 dias", marco: "Marco" };
const rotuloOrigemControle: Record<string, string> = { TCU: "TCU", TCE: "TCE", CGU: "CGU", auditoria_interna: "Auditoria interna" };
const rotuloSituacaoControle: Record<string, string> = { aberta: "Aberta", em_tratativa: "Em tratativa", atendida: "Atendida", vencida: "Vencida" };
const rotuloRisco: Record<string, string> = { alto: "Alto", medio: "Médio", baixo: "Baixo" };

async function montar(lista: Lista, org: string, busca: URLSearchParams): Promise<string> {
  const { gerarCsv } = exportacao;
  const hoje = hojeISO();
  const hojeBr = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());

  if (lista === "agenda") {
    const prazos = agenda.consolidarPrazos(await buscarPrazosAgenda(org), hoje).slice(0, LIMITE);
    return gerarCsv([
      { rotulo: "Data", valor: (p) => dt(p.data) },
      { rotulo: "Origem", valor: (p) => rotuloOrigemPrazo[p.origem] ?? p.origem },
      { rotulo: "Prazo", valor: (p) => p.titulo },
      { rotulo: "Situação", valor: (p) => rotuloSituacaoPrazo[p.situacao] ?? p.situacao },
      { rotulo: "Dias restantes", valor: (p) => p.situacao === "marco" ? null : p.diasRestantes },
    ], prazos);
  }

  return comOrganizacao(org, async (db) => {
    if (lista === "pagamentos") {
      const fila = (await carregarFilaPagamentos(db, org)).flatMap((grupo) => grupo.itens).slice(0, LIMITE);
      return gerarCsv([
        { rotulo: "Fonte de recurso", valor: (p) => p.fonteRecurso ?? fonteNaoInformada },
        { rotulo: "Categoria", valor: (p) => pagamentos.categorias[p.categoria] },
        { rotulo: "Posição na fila", valor: (p) => p.posicao },
        { rotulo: "Contrato", valor: (p) => p.numeroContrato },
        { rotulo: "Credor", valor: (p) => p.fornecedor },
        { rotulo: "Medição", valor: (p) => p.numeroMedicao },
        { rotulo: "Nota fiscal", valor: (p) => p.notaFiscal },
        { rotulo: "Exigível desde", valor: (p) => momentoPagamento(p.exigivelEm) },
        { rotulo: "Valor líquido (R$)", valor: (p) => p.valorLiquido.replace(".", ",") },
        { rotulo: "Pago em", valor: (p) => p.pagoEm ? momentoPagamento(p.pagoEm) : null },
        { rotulo: "Quebra de ordem", valor: (p) => p.quebraOrdem ? "Sim" : "Não" },
        { rotulo: "Justificativa", valor: (p) => p.justificativaQuebra },
      ], fila);
    }
    if (lista === "atas") {
      const registros = filtrarAtas(await listarAtas(db, org, hoje), busca.get("q"), busca.get("situacao")).slice(0, LIMITE);
      return gerarCsv([
        { rotulo: "Número", valor: (a) => a.numero },
        { rotulo: "Ano", valor: (a) => a.ano },
        { rotulo: "Objeto", valor: (a) => a.objeto },
        { rotulo: "Fornecedor", valor: (a) => a.fornecedorNome },
        { rotulo: "CNPJ do fornecedor", valor: (a) => formatarCnpj(a.fornecedorCnpj) },
        { rotulo: "Assinatura", valor: (a) => dt(a.dataAssinatura) },
        { rotulo: "Vigência efetiva", valor: (a) => dt(a.vigencia.fim) },
        { rotulo: "Situação", valor: (a) => rotuloVigenciaAta[a.estado] },
        { rotulo: "Valor registrado (R$)", valor: (a) => atas.emReais(a.valorRegistradoCentavos).replace(".", ",") },
        { rotulo: "Valor utilizado (R$)", valor: (a) => atas.emReais(a.valorConsumidoCentavos).replace(".", ",") },
        { rotulo: "Saldo (R$)", valor: (a) => atas.emReais(a.valorSaldoCentavos).replace(".", ",") },
        { rotulo: "Consumo (%)", valor: (a) => Math.round(a.consumoPercentual * 100) / 100 },
      ], registros);
    }
    if (lista === "fornecedores") {
      const filtros = filtrosFornecedores({
        ano: busca.get("ano"), situacao: busca.get("situacao"), ordem: busca.get("ordem"), direcao: busca.get("direcao"),
      });
      const { desempenho } = await carregarDesempenhoFornecedores(db, org, filtros, hoje);
      return gerarCsv([
        { rotulo: "Fornecedor", valor: (f) => f.nome },
        { rotulo: "Documento do fornecedor", valor: (f) => formatarCnpj(f.documento) },
        { rotulo: "Contratos", valor: (f) => f.contratos },
        { rotulo: "Valor global (R$)", valor: (f) => f.valorGlobalCentavos / 100 },
        { rotulo: "Fator médio ponderado do IMR (%)", valor: (f) => f.fatorImr === null ? null : Math.round(f.fatorImr * 10_000) / 100 },
        { rotulo: "Glosas (R$)", valor: (f) => f.glosasCentavos / 100 },
        { rotulo: "Ocorrências", valor: (f) => f.ocorrencias },
        { rotulo: "Penalidades por tipo", valor: detalharPenalidades },
        { rotulo: "Atraso médio das obrigações vencidas (dias)", valor: (f) => f.atrasoMedioDias === null ? null : Math.round(f.atrasoMedioDias * 100) / 100 },
      ], desempenho.slice(0, LIMITE));
    }
    if (lista === "contratos") {
      const l = await db.select().from(contrato).where(eq(contrato.organizacaoId, org)).orderBy(contrato.numero).limit(LIMITE);
      return gerarCsv([
        { rotulo: "Número", valor: (c) => c.numero },
        { rotulo: "Objeto", valor: (c) => c.objeto },
        { rotulo: "Fornecedor", valor: (c) => c.fornecedorNome },
        { rotulo: "CNPJ do fornecedor", valor: (c) => c.fornecedorCnpj },
        { rotulo: "Valor global (R$)", valor: (c) => num(c.valorGlobal) },
        { rotulo: "Início", valor: (c) => dt(c.dataAssinatura) },
        { rotulo: "Fim", valor: (c) => dt(c.dataFim) },
        { rotulo: "Situação", valor: (c) => rotuloContrato[c.situacao] },
      ], l);
    }
    if (lista === "medicoes") {
      const l = await db.select({ m: medicao, numeroContrato: contrato.numero }).from(medicao)
        .innerJoin(contrato, eq(contrato.id, medicao.contratoId))
        .where(eq(medicao.organizacaoId, org)).orderBy(desc(medicao.competencia)).limit(LIMITE);
      return gerarCsv([
        { rotulo: "Contrato", valor: (x) => x.numeroContrato },
        { rotulo: "Nº da medição", valor: (x) => x.m.numero },
        { rotulo: "Competência", valor: (x) => dt(x.m.competencia) },
        { rotulo: "Valor bruto (R$)", valor: (x) => num(x.m.valorBruto) },
        { rotulo: "Glosa (R$)", valor: (x) => num(x.m.valorGlosa) },
        { rotulo: "Valor líquido (R$)", valor: (x) => num(x.m.valorLiquido) },
        { rotulo: "Situação", valor: (x) => rotuloMedicao[x.m.situacao] },
      ], l);
    }
    if (lista === "determinacoes") {
      const l = await db.select().from(recomendacoesControle).where(eq(recomendacoesControle.orgaoId, org))
        .orderBy(asc(recomendacoesControle.prazo), asc(recomendacoesControle.numero)).limit(LIMITE);
      return gerarCsv([
        { rotulo: "Origem", valor: (r) => rotuloOrigemControle[r.origem] ?? r.origem },
        { rotulo: "Número", valor: (r) => r.numero },
        { rotulo: "Processo", valor: (r) => r.processo },
        { rotulo: "Tema", valor: (r) => r.tema },
        { rotulo: "Determinação", valor: (r) => r.determinacao },
        { rotulo: "Prazo", valor: (r) => dt(r.prazo) },
        { rotulo: "Situação", valor: (r) => rotuloSituacaoControle[r.situacao !== "atendida" && r.prazo < hojeBr ? "vencida" : r.situacao] },
        { rotulo: "Reincidência", valor: (r) => (r.reincidencia ? "Sim" : "Não") },
      ], l);
    }
    const l = await db.select({ i: itensPlano, ano: exercicios.ano, versao: planosContratacao.versao })
      .from(itensPlano)
      .innerJoin(planosContratacao, eq(planosContratacao.id, itensPlano.planoId))
      .innerJoin(exercicios, eq(exercicios.id, planosContratacao.exercicioId))
      .where(eq(itensPlano.orgaoId, org)).orderBy(desc(exercicios.ano), asc(itensPlano.objeto)).limit(LIMITE);
    return gerarCsv([
      { rotulo: "Exercício", valor: (x) => x.ano },
      { rotulo: "Versão do plano", valor: (x) => x.versao },
      { rotulo: "Objeto", valor: (x) => x.i.objeto },
      { rotulo: "Categoria", valor: (x) => x.i.categoria },
      { rotulo: "Quantidade", valor: (x) => num(x.i.quantidade) },
      { rotulo: "Valor estimado (R$)", valor: (x) => num(x.i.valorEstimado) },
      { rotulo: "Unidade responsável", valor: (x) => x.i.unidadeResponsavel },
      { rotulo: "Prazo", valor: (x) => dt(x.i.prazo) },
      { rotulo: "Dotação", valor: (x) => x.i.dotacao },
      { rotulo: "Classe de risco", valor: (x) => (x.i.classeRisco ? rotuloRisco[x.i.classeRisco] : null) },
    ], l);
  });
}

export async function GET(req: Request, { params }: { params: Promise<{ lista: string }> }) {
  const { lista } = await params;
  if (!(listas as readonly string[]).includes(lista)) return NextResponse.json({ erro: "Lista inexistente." }, { status: 404 });
  const sessao = await getSessao();
  if (sessao.papel === "fornecedor" || (lista === "pagamentos" && !podeGerirPagamentos(sessao.papel))) return NextResponse.json({ erro: "Sem permissão." }, { status: 403 });

  const csv = await montar(lista as Lista, sessao.organizacaoId, new URL(req.url).searchParams);
  const linhas = Math.max(0, csv.split("\r\n").length - 2);
  await comOrganizacao(sessao.organizacaoId, (tx) =>
    registrarEvento({ organizacaoId: sessao.organizacaoId, tipo: "criacao", entidade: "exportacao_csv", atorId: sessao.usuarioId, payload: { lista, linhas } }, tx));

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ciclogov-${lista}-${hojeISO()}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
