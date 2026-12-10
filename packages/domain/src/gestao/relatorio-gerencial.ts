import { AVISO_REVISAO, brl, dataValida, type Documento, type SecaoDocumento } from "../planejamento/tipos";

export const TITULO_RELATORIO_GERENCIAL = "Minuta de Relatório Gerencial Mensal";
export const LIMITE_ALERTAS_RELATORIO = 15;
export const ANALISE_PENDENTE = "Análise e providências: [PREENCHER]";

export interface CicloRelatorio {
  planejamento: { exercicio: number | null; itens: number; riscoAlto: number };
  preparatoria: { total: number; emElaboracao: number; concluidos: number; pendentesEtpTr: number };
  licitacoes: { emAndamento: number; homologadas: number };
  contratos: { vigentes: number; vencemEm30Dias: number };
  controle: { abertas: number; vencidas: number };
}

export interface DadosRelatorioGerencial {
  /** Nome do órgão, conforme o cadastro. */
  orgao: string;
  /** AAAA-MM */
  competencia: string;
  /** AAAA-MM-DD, data de emissão (opcional). */
  dataReferencia?: string;
  ciclo: CicloRelatorio | null;
  financeiro: { contratado: number; medidoNoMes: number; acumulado: number; glosas: number };
  fornecedores: {
    hhi: number;
    faixa: "baixa" | "moderada" | "alta";
    maiores: ReadonlyArray<{ nome: string; contratos: number; valor: number; participacaoPercentual: number }>;
  };
  alertas: ReadonlyArray<{ nivel: "critico" | "atencao"; titulo: string }>;
  prazosProximos30: ReadonlyArray<{ data: string; titulo: string }>;
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const FAIXAS = { baixa: "baixa", moderada: "moderada", alta: "alta" } as const;
const decimal = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const formatarDia = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
const limpar = (valor: string) => valor.replace(/\s*[–—]\s*/g, ", ").replace(/\s+/g, " ").trim();
const negrito = (valor: string) => `**${valor}**`;
const plural = (n: number, singular: string, pluralForma: string) => `${inteiro.format(n)} ${n === 1 ? singular : pluralForma}`;

export function competenciaValida(competencia: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(competencia) && !competencia.startsWith("0000-");
}

export function rotuloCompetencia(competencia: string): string {
  return `${MESES[Number(competencia.slice(5, 7)) - 1]} de ${competencia.slice(0, 4)}`;
}

export function gerarRelatorioGerencial(dados: DadosRelatorioGerencial): Documento {
  if (!competenciaValida(dados.competencia)) throw new Error("Competência inválida: use AAAA-MM.");
  if (dados.dataReferencia !== undefined && !dataValida(dados.dataReferencia)) throw new Error("Data de referência inválida: use AAAA-MM-DD.");
  const periodo = rotuloCompetencia(dados.competencia);
  const secoes: SecaoDocumento[] = [];
  const adicionar = (titulo: string, linhas: string[], comAnalise = true) => {
    const texto = [...linhas, ...(comAnalise ? ["", ANALISE_PENDENTE] : [])].join("\n");
    secoes.push({ id: String(secoes.length + 1), titulo, texto, obrigatoria: true, pendente: false });
  };

  adicionar("Identificação", [
    negrito(`Relatório gerencial referente à competência de ${periodo}.`),
    `Órgão: ${limpar(dados.orgao) || "não informado"}`,
    `Competência: ${dados.competencia.slice(5, 7)}/${dados.competencia.slice(0, 4)}`,
    ...(dados.dataReferencia ? [`Data de referência dos prazos e alertas: ${formatarDia(dados.dataReferencia)}`] : []),
  ], false);

  const c = dados.ciclo;
  adicionar("Ciclo da contratação", c ? [
    negrito(`Em ${periodo}, o órgão tem ${plural(c.contratos.vigentes, "contrato vigente", "contratos vigentes")}, dos quais ${inteiro.format(c.contratos.vencemEm30Dias)} vencem em até 30 dias.`),
    `Planejamento: ${c.planejamento.exercicio === null ? "sem plano de contratações cadastrado" : `exercício ${c.planejamento.exercicio}, ${plural(c.planejamento.itens, "item", "itens")} no plano, ${inteiro.format(c.planejamento.riscoAlto)} de risco alto`}.`,
    `Fase preparatória: ${plural(c.preparatoria.total, "processo", "processos")}, ${inteiro.format(c.preparatoria.concluidos)} concluído(s), ${inteiro.format(c.preparatoria.emElaboracao)} em elaboração e ${inteiro.format(c.preparatoria.pendentesEtpTr)} com ETP ou TR pendente.`,
    `Licitações: ${inteiro.format(c.licitacoes.emAndamento)} em andamento e ${inteiro.format(c.licitacoes.homologadas)} homologada(s).`,
    `Controle: ${inteiro.format(c.controle.abertas)} determinação(ões) ou recomendação(ões) em aberto, ${inteiro.format(c.controle.vencidas)} com prazo vencido.`,
  ] : [negrito("Os dados do ciclo da contratação não estão disponíveis para esta emissão.")]);

  const f = dados.financeiro;
  adicionar("Execução financeira", [
    negrito(`Em ${periodo}, o valor líquido medido e aprovado foi de ${brl(f.medidoNoMes)}.`),
    `Valor contratado (contratos vigentes): ${brl(f.contratado)}`,
    `Medido no mês: ${brl(f.medidoNoMes)}`,
    `Acumulado das medições aprovadas até a competência: ${brl(f.acumulado)}`,
    f.contratado > 0
      ? `Percentual acumulado sobre o valor contratado: ${decimal.format(f.acumulado / f.contratado * 100)}%`
      : "Percentual acumulado indisponível sem valor contratado positivo.",
    `Glosas aprovadas no mês: ${brl(f.glosas)}`,
  ]);

  const forn = dados.fornecedores;
  const maiores = forn.maiores.slice(0, 5);
  adicionar("Concentração de fornecedores", forn.maiores.length ? [
    negrito(`O índice de concentração (HHI) é de ${decimal.format(forn.hhi)}, faixa ${FAIXAS[forn.faixa]}.`),
    ...maiores.map((m, i) => `${i + 1}º ${limpar(m.nome)}: ${plural(m.contratos, "contrato", "contratos")}, ${brl(m.valor)}, ${decimal.format(m.participacaoPercentual)}% do valor total.`),
    "Indicador gerencial para apoiar o planejamento; concentração não indica irregularidade por si só.",
  ] : [negrito("Não há contratos de fornecedores para calcular a concentração."), `HHI: ${decimal.format(forn.hhi)}`]);

  const ordenados = [...dados.alertas].sort((a, b) => (a.nivel === b.nivel ? 0 : a.nivel === "critico" ? -1 : 1));
  const exibidos = ordenados.slice(0, LIMITE_ALERTAS_RELATORIO);
  const criticos = dados.alertas.filter((a) => a.nivel === "critico").length;
  adicionar("Alertas", dados.alertas.length ? [
    negrito(`Há ${plural(criticos, "alerta crítico", "alertas críticos")} e ${plural(dados.alertas.length - criticos, "alerta de atenção", "alertas de atenção")}.`),
    ...exibidos.map((a) => `${a.nivel === "critico" ? "Crítico" : "Atenção"}: ${limpar(a.titulo)}`),
    ...(ordenados.length > exibidos.length ? [`Há mais ${plural(ordenados.length - exibidos.length, "alerta", "alertas")} além dos ${LIMITE_ALERTAS_RELATORIO} listados.`] : []),
  ] : [negrito("Nenhum alerta crítico ou de atenção na data de referência.")]);

  const prazos = [...dados.prazosProximos30].sort((a, b) => a.data.localeCompare(b.data));
  adicionar("Prazos dos próximos 30 dias", prazos.length ? [
    negrito(`Há ${plural(prazos.length, "prazo", "prazos")} nos próximos 30 dias.`),
    ...prazos.map((p) => `${formatarDia(p.data)}: ${limpar(p.titulo)}`),
  ] : [negrito("Nenhum prazo registrado para os próximos 30 dias.")]);

  adicionar("Assinatura do gestor", [
    "Gestor responsável: ______________________________",
    "Cargo/matrícula: ______________________________",
    "Assinatura: ______________________________",
    "Local e data: ______________________________",
  ], false);

  return {
    titulo: TITULO_RELATORIO_GERENCIAL,
    secoes,
    pendencias: [],
    aviso: `${AVISO_REVISAO} Confira os números e complete a análise antes de assinar.`,
  };
}

/**
 * Data de referência de alertas e prazos do relatório: último dia da competência quando ela é
 * anterior ao mês de "hoje"; caso contrário, hoje. Entradas: AAAA-MM e AAAA-MM-DD.
 */
export function dataReferenciaCompetencia(competencia: string, hoje: string): string {
  if (!competenciaValida(competencia)) throw new Error("Competência inválida: use AAAA-MM.");
  if (competencia >= hoje.slice(0, 7)) return hoje;
  const ano = Number(competencia.slice(0, 4));
  const mes = Number(competencia.slice(5, 7));
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return `${competencia}-${String(ultimo).padStart(2, "0")}`;
}
