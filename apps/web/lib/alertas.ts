import { cache } from "react";
import { and, eq, exists, isNull, lt } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { aditivo, contrato, contratoCronograma, contratoGarantia, contratoRisco, medicao, pagamentoOrdem } from "@contratacao/db/schema";
import { aditivos as dominioAditivos, agenda, cronograma, garantia as dominioGarantia, risco as dominioRisco, prorrogacao as dominioProrrogacao, hojeISO, pagamentos } from "@contratacao/domain";
import { buscarPrazosAgenda } from "@/lib/agenda";

export type NivelAlerta = "critico" | "atencao";
export type OrigemAlerta = agenda.OrigemPrazo | "medicao" | "prorrogacao" | "garantia_cobertura" | "risco_contrato" | "cronograma" | "pagamento";

export interface Alerta {
  nivel: NivelAlerta;
  titulo: string;
  href: string;
  origem: OrigemAlerta;
  /** AAAA-MM-DD usada na ordenação (prazo, competência ou fim da vigência). */
  data: string;
}

export interface DadosAlertas {
  prazos: agenda.PrazoAgenda[];
  medicoesSubmetidas: { id: string; contratoNumero: string; numero: number; competencia: string }[];
  contratos: { id: string; numero: string; valorGlobal: string | number; dataAssinatura: string; dataFim: string; categoria: string; situacao: string; continuo?: boolean | null; reforma?: boolean }[];
  aditivos: (dominioAditivos.AditivoLimite & { contratoId: string })[];
  /** Garantias vigentes; o vencimento já entra pela agenda, aqui só a cobertura do fim do contrato. */
  garantias?: { contratoId: string; vencimento: string }[];
  /** Riscos da execução; entram os abertos de nível alto (atenção) ou crítico (crítico). */
  riscos?: { contratoId: string; descricao: string; probabilidade: number; impacto: number; situacao: string }[];
  previsoesCronograma?: (cronograma.Previsao & { contratoId: string })[];
  pagamentosAtrasados?: { id: string; contratoNumero: string; numeroMedicao: number; exigivelEm: Date }[];
  medicoesCronograma?: (cronograma.MedicaoCronograma & { contratoId: string })[];
}

export const LIMITE_ALERTAS = 50;
const URGENCIA_PRORROGACAO_DIAS = 60;

function plural(n: number, s: string, p: string) {
  return `${n} ${n === 1 ? s : p}`;
}

function agruparPorContrato<T extends { contratoId: string }>(registros: readonly T[]) {
  const grupos = new Map<string, T[]>();
  for (const item of registros) {
    const grupo = grupos.get(item.contratoId);
    if (grupo) grupo.push(item);
    else grupos.set(item.contratoId, [item]);
  }
  return grupos;
}

// Função pura: sem relógio nem banco. "hoje" é AAAA-MM-DD.
export function montarAlertas(dados: DadosAlertas, hoje: string): Alerta[] {
  const alertas: Alerta[] = [];

  for (const p of agenda.consolidarPrazos(dados.prazos, hoje)) {
    if (p.origem === "ata_vigencia") {
      if (p.ataMarcoDias && p.ataVigenciaFim && p.diasRestantes <= 0) {
        const restantes = (Date.parse(p.ataVigenciaFim) - Date.parse(hoje)) / 86_400_000;
        if (restantes >= 0 && restantes <= p.ataMarcoDias && (p.ataMarcoDias === 30 || restantes > p.ataMarcoDias - 30)) {
          const prazo = restantes === 0 ? "Vence hoje" : `Vence em ${plural(restantes, "dia", "dias")}`;
          alertas.push({ nivel: restantes === 0 ? "critico" : "atencao", origem: p.origem, href: p.href, data: p.ataVigenciaFim, titulo: `${p.titulo}. ${prazo}` });
        }
      }
    } else if (p.origem === "ata_consumo") {
      if (p.diasRestantes <= 0) alertas.push({ nivel: "atencao", origem: p.origem, href: p.href, data: p.data, titulo: p.titulo });
    } else if (p.origem === "aditivo") {
      if (p.diasRestantes >= -7 && p.diasRestantes <= 0) {
        alertas.push({ nivel: "atencao", origem: p.origem, href: p.href, data: p.data, titulo: p.titulo });
      }
    } else if (p.origem === "reajuste") {
      if (p.diasRestantes <= 0) {
        alertas.push({ nivel: "atencao", origem: p.origem, href: p.href, data: p.data, titulo: p.titulo });
      }
    } else if (p.situacao === "vencido") {
      alertas.push({ nivel: "critico", origem: p.origem, href: p.href, data: p.data, titulo: `${p.titulo}. Vencido há ${plural(-p.diasRestantes, "dia", "dias")}` });
    } else if (p.situacao === "hoje") {
      alertas.push({ nivel: "critico", origem: p.origem, href: p.href, data: p.data, titulo: `${p.titulo}. Vence hoje` });
    } else if (p.situacao === "7dias") {
      alertas.push({ nivel: "atencao", origem: p.origem, href: p.href, data: p.data, titulo: `${p.titulo}. Vence em ${plural(p.diasRestantes, "dia", "dias")}` });
    }
  }

  for (const m of dados.medicoesSubmetidas) {
    alertas.push({ nivel: "atencao", origem: "medicao", href: "/medicoes", data: m.competencia.slice(0, 10), titulo: `Medição ${m.numero} do contrato ${m.contratoNumero} aguardando decisão` });
  }

  for (const p of dados.pagamentosAtrasados ?? []) {
    alertas.push({
      nivel: "critico", origem: "pagamento", href: `/pagamentos#pagamento-${p.id}`, data: p.exigivelEm.toISOString().slice(0, 10),
      titulo: `Medição ${p.numeroMedicao} do contrato ${p.contratoNumero} exigível há mais de 30 dias`,
    });
  }

  const porContrato = agruparPorContrato(dados.aditivos);
  const previsoes = agruparPorContrato(dados.previsoesCronograma ?? []);
  const realizadas = agruparPorContrato(dados.medicoesCronograma ?? []);
  const competenciaAtual = hoje.slice(0, 7);

  const garantiasPorContrato = new Map<string, string>();
  for (const g of dados.garantias ?? []) {
    const atual = garantiasPorContrato.get(g.contratoId);
    if (!atual || g.vencimento > atual) garantiasPorContrato.set(g.contratoId, g.vencimento);
  }

  const vigencias = new Map(dados.prazos
    .filter((p) => p.origem === "contrato")
    .map((p) => [p.contratoId ?? p.id, p.data]));
  for (const contrato of dados.contratos) {
    const c = { ...contrato, dataFim: vigencias.get(contrato.id) ?? contrato.dataFim };
    if (c.situacao === "encerrado") continue;
    for (const r of dados.riscos ?? []) {
      if (r.contratoId !== c.id || !dominioRisco.exigeAtencao(r)) continue;
      const nivel = dominioRisco.nivelRisco(r.probabilidade, r.impacto);
      alertas.push({ nivel: nivel === "critico" ? "critico" : "atencao", origem: "risco_contrato", href: `/contratos/${c.id}#riscos`, data: hoje, titulo: `Contrato ${c.numero}: risco ${nivel === "critico" ? "crítico" : "alto"} em aberto (${r.descricao.length > 80 ? `${r.descricao.slice(0, 77)}...` : r.descricao})` });
    }
    const curva = cronograma.compararCronograma(previsoes.get(c.id) ?? [], realizadas.get(c.id) ?? [], String(c.valorGlobal));
    const ponto = curva.filter((p) => p.competencia < competenciaAtual).at(-1);
    if (ponto?.atrasoSuperiorADezPontos) {
      const desvio = (-ponto.desvioFisicoAcumulado).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
      alertas.push({
        nivel: "atencao", origem: "cronograma", href: `/contratos/${c.id}#cronograma`,
        data: `${ponto.competencia}-01`, titulo: `Contrato ${c.numero} com atraso de ${desvio} p.p. no cronograma físico-financeiro`,
      });
    }
    // Cobertura: usa a garantia vigente de vencimento mais tardio.
    const venc = garantiasPorContrato.get(c.id);
    if (venc && dominioGarantia.venceAntesDoFimDoContrato({ vencimento: venc }, c.dataFim)) {
      alertas.push({ nivel: "atencao", origem: "garantia_cobertura", href: `/contratos/${c.id}#garantia`, data: venc, titulo: `Contrato ${c.numero}: garantia vence antes do fim do contrato` });
    }
    const lim = dominioAditivos.calcularLimiteAlteracoes({ valorInicial: c.valorGlobal, aditivos: porContrato.get(c.id) ?? [], reforma: dominioAditivos.reformaEfetiva(c.reforma) });
    const href = `/contratos/${c.id}/aditivos`;
    const itens: [string, dominioAditivos.SituacaoLimite, number, number][] = [
      ["acréscimos", lim.situacaoAcrescimo, lim.percAcrescimo, lim.limiteAcrescimo],
      ["supressões", lim.situacaoSupressao, lim.percSupressao, lim.limiteSupressao],
    ];
    for (const [rot, sit, perc, teto] of itens) {
      if (sit === "ok") continue;
      const pc = perc.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
      alertas.push({
        nivel: sit === "excedido" ? "critico" : "atencao", origem: "aditivo", href, data: c.dataFim,
        titulo: sit === "excedido" ? `Contrato ${c.numero}: limite de ${rot} excedido (${pc}% de ${teto}%)` : `Contrato ${c.numero}: ${rot} em ${pc}% do limite de ${teto}%`,
      });
    }

    // Até 7 dias a agenda já avisa o fim da vigência; aqui entra só a faixa seguinte, até 60 dias.
    const natureza = dominioProrrogacao.resolverContinuo(c.continuo, c.categoria);
    if (c.situacao === "vigente" && natureza.continuo) {
      const p = dominioProrrogacao.avaliarProrrogacao({ dataInicio: c.dataAssinatura, dataFimAtual: c.dataFim, continuo: true, hoje });
      if (p.diasParaFim > 7 && p.diasParaFim <= URGENCIA_PRORROGACAO_DIAS) {
        alertas.push({ nivel: "atencao", origem: "prorrogacao", href: `/contratos/${c.id}#prorrogacao`, data: c.dataFim, titulo: `Contrato ${c.numero} (contínuo${natureza.presumido ? ", presumido; confira" : ""}): prorrogação urgente, vigência termina em ${plural(p.diasParaFim, "dia", "dias")}` });
      }
    }
  }

  return alertas
    .sort((a, b) => (a.nivel === b.nivel ? 0 : a.nivel === "critico" ? -1 : 1) || a.data.localeCompare(b.data) || a.titulo.localeCompare(b.titulo))
    .slice(0, LIMITE_ALERTAS);
}

// Carrega o que falta além da agenda (que já tem sua consulta) e monta a lista. Cache por requisição:
// layout e página compartilham o mesmo resultado. "referencia" (AAAA-MM-DD) substitui hoje, p.ex. no relatório de competência passada.
export const buscarAlertas = cache(async (organizacaoId: string, referencia?: string, incluirPagamentos = false): Promise<Alerta[]> => {
  const hoje = referencia ?? hojeISO();
  const [prazos, extra] = await Promise.all([
    buscarPrazosAgenda(organizacaoId, hoje),
    comOrganizacao(organizacaoId, async (db) => {
      const [contratos, submetidas, aditivos, garantias, riscos, previsoesCronograma, medicoesCronograma, pagamentosAtrasados] = await Promise.all([
        db.select({ id: contrato.id, numero: contrato.numero, valorGlobal: contrato.valorGlobal, dataAssinatura: contrato.dataAssinatura, dataFim: contrato.dataFim, categoria: contrato.categoria, situacao: contrato.situacao, continuo: contrato.continuo, reforma: contrato.reformaEdificioEquipamento })
          .from(contrato).where(eq(contrato.organizacaoId, organizacaoId)),
        db.select({ id: medicao.id, contratoId: medicao.contratoId, numero: medicao.numero, competencia: medicao.competencia })
          .from(medicao).where(and(eq(medicao.organizacaoId, organizacaoId), eq(medicao.situacao, "submetida"))),
        db.select({
          id: aditivo.id, propostaId: aditivo.propostaId, contratoId: aditivo.contratoId, tipo: aditivo.tipo, valor: aditivo.valor,
          acrescimoCentavos: aditivo.acrescimoCentavos, supressaoCentavos: aditivo.supressaoCentavos,
        }).from(aditivo).where(eq(aditivo.organizacaoId, organizacaoId)),
        db.select({ contratoId: contratoGarantia.contratoId, vencimento: contratoGarantia.vencimento })
          .from(contratoGarantia).where(and(eq(contratoGarantia.organizacaoId, organizacaoId), eq(contratoGarantia.situacao, "vigente"))),
        db.select({ contratoId: contratoRisco.contratoId, descricao: contratoRisco.descricao, probabilidade: contratoRisco.probabilidade, impacto: contratoRisco.impacto, situacao: contratoRisco.situacao })
          .from(contratoRisco).where(and(eq(contratoRisco.organizacaoId, organizacaoId), eq(contratoRisco.situacao, "aberto"))),
        db.select({
          contratoId: contratoCronograma.contratoId,
          competencia: contratoCronograma.competencia,
          percentualFisicoPrevisto: contratoCronograma.percentualFisicoPrevisto,
          valorPrevisto: contratoCronograma.valorPrevisto,
        }).from(contratoCronograma).where(eq(contratoCronograma.organizacaoId, organizacaoId)),
        db.select({ contratoId: medicao.contratoId, competencia: medicao.competencia, situacao: medicao.situacao, valorLiquido: medicao.valorLiquido })
          .from(medicao).where(and(
            eq(medicao.organizacaoId, organizacaoId),
            eq(medicao.situacao, "aprovada"),
            exists(db.select({ id: contratoCronograma.id }).from(contratoCronograma).where(and(
              eq(contratoCronograma.organizacaoId, organizacaoId),
              eq(contratoCronograma.contratoId, medicao.contratoId),
            ))),
          )),
        incluirPagamentos ? db.select({
          id: pagamentoOrdem.id, contratoNumero: contrato.numero, numeroMedicao: medicao.numero, exigivelEm: pagamentoOrdem.exigivelEm,
        }).from(pagamentoOrdem)
          .innerJoin(contrato, and(eq(contrato.id, pagamentoOrdem.contratoId), eq(contrato.organizacaoId, organizacaoId)))
          .innerJoin(medicao, and(eq(medicao.id, pagamentoOrdem.medicaoId), eq(medicao.organizacaoId, organizacaoId)))
          .where(and(eq(pagamentoOrdem.organizacaoId, organizacaoId), isNull(pagamentoOrdem.pagoEm),
            lt(pagamentoOrdem.exigivelEm, pagamentos.limiteExigibilidade(new Date()))))
          .orderBy(pagamentoOrdem.exigivelEm, pagamentoOrdem.id).limit(LIMITE_ALERTAS) : [],
      ]);
      return { contratos, submetidas, aditivos, garantias, riscos, previsoesCronograma, medicoesCronograma, pagamentosAtrasados };
    }),
  ]);
  const numero = new Map(extra.contratos.map((c) => [c.id, c.numero]));
  return montarAlertas({
    prazos,
    contratos: extra.contratos,
    aditivos: dominioAditivos.termosAtuais(extra.aditivos),
    garantias: extra.garantias,
    riscos: extra.riscos,
    pagamentosAtrasados: extra.pagamentosAtrasados,
    previsoesCronograma: extra.previsoesCronograma,
    medicoesCronograma: extra.medicoesCronograma,
    medicoesSubmetidas: extra.submetidas.map((m) => ({ id: m.id, numero: m.numero, competencia: m.competencia, contratoNumero: numero.get(m.contratoId) ?? "" })),
  }, hoje);
});
