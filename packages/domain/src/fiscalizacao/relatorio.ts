import { calcularVencimentos } from "../contrato-vivo/calcular-vencimentos";
import type { ResumoMensal } from "../diario-obra";
import { curvaAbc, participacaoPorClasse } from "../orcamento-obra";
import { AVISO_REVISAO, brl, PREENCHER, type Documento, type SecaoDocumento } from "../planejamento/tipos";

import { ROTULO_SITUACAO_ENCERRAMENTO, TITULO_ENCERRAMENTO, type ItemChecklistEncerramento } from "./encerramento";

export const TITULO_RELATORIO_FISCALIZACAO = "Minuta de Relatório de Fiscalização";

interface MedicaoRelatorio {
  numero: number;
  competencia: string;
  situacao: "rascunho" | "submetida" | "aprovada" | "rejeitada";
  valorBruto: number;
  valorGlosa: number;
  valorLiquido: number;
  linhas: ReadonlyArray<{ descricao: string; subtotal: number }>;
  glosas: ReadonlyArray<{ valor: number; motivo: string }>;
}

export interface DadosRelatorioFiscalizacao {
  competencia: string;
  resumoDiario?: ResumoMensal;
  checklist?: readonly ItemChecklistEncerramento[];
  dataReferencia: string;
  contrato: { numero: string; objeto: string; fornecedorNome: string; valorGlobal: number };
  fiscal?: { nome: string; portaria?: string | null } | null;
  medicoes: readonly MedicaoRelatorio[];
  itens: Array<{ descricao: string; quantidade: number; valorUnitario: number }>;
  recebimentos: ReadonlyArray<{ data: string; situacao: string; parecer: string | null }>;
  ocorrencias: ReadonlyArray<{ criadoEm: string; tipo: string; gravidade: string; descricao: string; status: string }>;
  evidencias: ReadonlyArray<{ criadoEm: string; nomeArquivo: string; tipo: string; sha256: string }>;
  obrigacoes: ReadonlyArray<{ id: string; descricao: string; tipo: string; criadoEm: string; dataLimite: string | null; prazoDias: number | null }>;
}

const percentual = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const formatarDia = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
const texto = (valor: string) => valor.replace(/[\u2013\u2014]/g, "-").replace(/\s+/g, " ").trim();
const lista = (linhas: string[], vazio: string) => linhas.length ? linhas.map((linha) => `- ${linha}`).join("\n") : vazio;

export function gerarRelatorioFiscalizacao(dados: DadosRelatorioFiscalizacao): Documento {
  const { competencia, contrato, fiscal, medicoes, itens, dataReferencia } = dados;
  const noPeriodo = (data: string) => data.slice(0, 7) === competencia;
  const medicoesDoMes = medicoes.filter((m) => noPeriodo(m.competencia));
  const medido = medicoes
    .filter((m) => m.competencia.slice(0, 7) <= competencia && m.situacao === "aprovada")
    .reduce((total, m) => total + m.valorLiquido, 0);

  const medicoesParaAbc = medicoesDoMes.filter((m) => m.situacao !== "rejeitada" && m.valorBruto > 0);
  const curva = curvaAbc(itens);
  const participacao = curva.total > 0 && medicoesParaAbc.every((m) => m.linhas.length > 0)
    ? participacaoPorClasse(medicoesParaAbc.flatMap((m) => m.linhas), curva)
    : null;

  const glosas = medicoesDoMes.flatMap((m) => {
    if (m.glosas.length) {
      return m.glosas.map((g) => `Medição nº ${m.numero}: ${brl(g.valor)}. Motivo: ${texto(g.motivo) || "não registrado"}.`);
    }
    return m.valorGlosa > 0 ? [`Medição nº ${m.numero}: ${brl(m.valorGlosa)}. Motivo não registrado.`] : [];
  });

  const { vencidos, aVencer } = calcularVencimentos({
    hoje: dataReferencia,
    diasJanela: 30,
    contratos: [],
    obrigacoes: dados.obrigacoes.map((o) => ({
      id: o.id,
      contratoId: "",
      contratoNumero: contrato.numero,
      tipo: o.tipo,
      obrigacaoTipo: o.tipo,
      criadoEm: o.criadoEm,
      prazoDias: o.prazoDias,
      dataLimite: o.dataLimite,
    })),
  });
  const obrigacoesPorId = new Map(dados.obrigacoes.map((o) => [o.id, o]));
  const prazos = [...vencidos, ...aVencer].map((o) => {
    const obrigacao = obrigacoesPorId.get(o.obrigacaoId)!;
    const status = o.status === "vencido" ? "Vencida" : o.diasRestantes === 0 ? "Vence" : "A vencer";
    return `${status} em ${formatarDia(o.dataLimite!)}. ${texto(obrigacao.descricao)} (${texto(obrigacao.tipo)}).`;
  });

  const secoes: SecaoDocumento[] = [];
  const adicionar = (titulo: string, conteudo: string, pendente = false) => {
    secoes.push({ id: String(secoes.length + 1), titulo, texto: conteudo, obrigatoria: true, pendente });
  };

  adicionar("Identificação", lista([
    `Contrato: ${texto(contrato.numero)}`,
    `Objeto: ${texto(contrato.objeto)}`,
    `Fornecedor: ${texto(contrato.fornecedorNome)}`,
    `Competência: ${competencia}`,
    `Fiscal: ${fiscal ? texto(fiscal.nome) : "Sem designação registrada no período"}`,
    ...(fiscal?.portaria ? [`Portaria: ${texto(fiscal.portaria)}`] : []),
  ], ""));
  adicionar("Execução no período", [
    lista(medicoesDoMes.map((m) =>
      `Medição nº ${m.numero} (${m.situacao}). Bruto: ${brl(m.valorBruto)}. Glosa: ${brl(m.valorGlosa)}. Líquido: ${brl(m.valorLiquido)}.`,
    ), "Nenhuma medição registrada na competência."),
    `Valor líquido acumulado das medições aprovadas até a competência: ${brl(medido)}.`,
    contrato.valorGlobal > 0
      ? `Percentual acumulado sobre o valor global: ${percentual.format(medido / contrato.valorGlobal * 100)}%.`
      : "Percentual acumulado indisponível sem valor global positivo.",
    ...(participacao ? [`Itens da classe A: ${percentual.format(participacao.A)}% do valor bruto medido no período, excluídas as medições rejeitadas.`] : []),
  ].join("\n\n"));
  if (dados.resumoDiario?.diasRegistrados) {
    const { diasRegistrados, diasImpraticaveis, efetivoMedio } = dados.resumoDiario;
    secoes.push({
      id: String(secoes.length + 1),
      titulo: "Diário de obra",
      texto: lista([
        `${diasRegistrados} ${diasRegistrados === 1 ? "dia com registro" : "dias com registro"}.`,
        `${diasImpraticaveis} ${diasImpraticaveis === 1 ? "dia impraticável" : "dias impraticáveis"}.`,
        `Efetivo médio diário de ${percentual.format(efetivoMedio)} pessoas.`,
      ], ""),
      obrigatoria: false,
      pendente: false,
    });
  }
  adicionar("Glosas", lista(glosas, "Nenhuma glosa registrada na competência."));
  adicionar("Recebimentos e pareceres", lista(dados.recebimentos.filter((r) => noPeriodo(r.data)).map((r) =>
    `${formatarDia(r.data)}. Situação: ${texto(r.situacao)}. Parecer: ${r.parecer ? texto(r.parecer) : "não registrado"}.`,
  ), "Nenhum recebimento registrado na competência."));
  adicionar("Ocorrências do período", lista(dados.ocorrencias.filter((o) => noPeriodo(o.criadoEm)).map((o) =>
    `${formatarDia(o.criadoEm)}. ${texto(o.tipo)} (${texto(o.gravidade)}, ${texto(o.status)}): ${texto(o.descricao)}`,
  ), "Nenhuma ocorrência registrada na competência."));
  adicionar("Evidências do período", lista(dados.evidencias.filter((e) => noPeriodo(e.criadoEm)).map((e) =>
    `${texto(e.nomeArquivo)} (${texto(e.tipo)}). SHA-256 (12 primeiros caracteres): ${e.sha256.slice(0, 12)}.`,
  ), "Nenhuma evidência registrada na competência."));
  adicionar("Obrigações vencidas ou a vencer em 30 dias", [
    `Data de referência: ${formatarDia(dataReferencia)}.`,
    lista(prazos, "Nenhuma obrigação registrada nessa janela de prazos."),
  ].join("\n\n"));
  if (dados.checklist?.length) {
    secoes.push({
      id: String(secoes.length + 1),
      titulo: TITULO_ENCERRAMENTO,
      texto: lista(dados.checklist.map((item) => {
        const situacao = item.chave === "saldo" ? "Informativo" : ROTULO_SITUACAO_ENCERRAMENTO[item.situacao];
        return `${item.rotulo} (${situacao}). ${item.detalhe}`;
      }), ""),
      obrigatoria: false,
      pendente: false,
    });
  }
  adicionar("Providências recomendadas", PREENCHER("registrar as providências recomendadas"), true);
  adicionar("Conclusão do fiscal", PREENCHER("registrar a conclusão após a conferência"), true);
  adicionar("Assinatura do fiscal", "- Assinatura: ______________________________\n- Local e data: ______________________________");

  return {
    titulo: TITULO_RELATORIO_FISCALIZACAO,
    secoes,
    pendencias: [],
    aviso: `${AVISO_REVISAO} Confira os registros e complete a minuta antes de assinar.`,
  };
}
