// Contagens do painel "Ciclo da contratação" do Início. Funções puras: recebem as linhas já buscadas e a
// data de hoje (AAAA-MM-DD) como parâmetro, sem relógio, sessão nem banco. A busca fica em painel-ciclo-carga.ts.

export interface LinhaItemPlano { ano: number; versao: number; classeRisco: string | null }
export interface LinhaProcesso { dfd: string; precos: string; etp: string; tr: string }
export interface LinhaLicitacao { situacao: string }
export interface LinhaContrato { situacao: string; dataFim: string }
export interface LinhaRecomendacao { situacao: string; prazo: string }

export interface DadosPainelCiclo {
  itens: LinhaItemPlano[];
  processos: LinhaProcesso[];
  licitacoes: LinhaLicitacao[];
  contratos: LinhaContrato[];
  recomendacoes: LinhaRecomendacao[];
}

export interface PainelCiclo {
  planejamento: { exercicio: number | null; itens: number; riscoAlto: number };
  preparatoria: { total: number; emElaboracao: number; concluidos: number; pendentesEtpTr: number };
  licitacoes: { emAndamento: number; homologadas: number };
  contratos: { vigentes: number; vencemEm30Dias: number };
  controle: { abertas: number; vencidas: number };
}

export const JANELA_VENCIMENTO_DIAS = 30;

const dia = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00Z`).getTime();
const diasEntre = (de: string, ate: string) => Math.round((dia(ate) - dia(de)) / 86_400_000);

/** Exercício do PCA a exibir: o do ano de `hoje`, se houver itens; senão o mais recente. */
export function exercicioDoPainel(itens: LinhaItemPlano[], hoje: string): number | null {
  if (!itens.length) return null;
  const corrente = Number(hoje.slice(0, 4));
  if (itens.some((i) => i.ano === corrente)) return corrente;
  return Math.max(...itens.map((i) => i.ano));
}

export function planejamentoDoPainel(itens: LinhaItemPlano[], hoje: string) {
  const exercicio = exercicioDoPainel(itens, hoje);
  if (exercicio === null) return { exercicio, itens: 0, riscoAlto: 0 };
  const doExercicio = itens.filter((i) => i.ano === exercicio);
  // Só a versão mais recente do plano do exercício vale.
  const ultima = Math.max(...doExercicio.map((i) => i.versao));
  const vigentes = doExercicio.filter((i) => i.versao === ultima);
  return { exercicio, itens: vigentes.length, riscoAlto: vigentes.filter((i) => i.classeRisco === "alto").length };
}

/** Processo concluído: DFD, preços, ETP e TR concluídos. ETP ou TR que não esteja concluído é pendente. */
export function preparatoriaDoPainel(processos: LinhaProcesso[]) {
  const concluido = (p: LinhaProcesso) => [p.dfd, p.precos, p.etp, p.tr].every((s) => s === "concluida");
  const concluidos = processos.filter(concluido).length;
  return {
    total: processos.length,
    emElaboracao: processos.length - concluidos,
    concluidos,
    pendentesEtpTr: processos.filter((p) => p.etp !== "concluida" || p.tr !== "concluida").length,
  };
}

export function licitacoesDoPainel(licitacoes: LinhaLicitacao[]) {
  return {
    emAndamento: licitacoes.filter((l) => l.situacao === "aberta" || l.situacao === "em_andamento").length,
    homologadas: licitacoes.filter((l) => l.situacao === "homologada").length,
  };
}

export function contratosDoPainel(contratos: LinhaContrato[], hoje: string) {
  const vigentes = contratos.filter((c) => c.situacao === "vigente");
  return {
    vigentes: vigentes.length,
    vencemEm30Dias: vigentes.filter((c) => { const d = diasEntre(hoje, c.dataFim); return d >= 0 && d <= JANELA_VENCIMENTO_DIAS; }).length,
  };
}

/** Aberta: ainda não atendida. Vencida: não atendida e com prazo anterior a `hoje`. */
export function controleDoPainel(recomendacoes: LinhaRecomendacao[], hoje: string) {
  const abertas = recomendacoes.filter((r) => r.situacao !== "atendida");
  return { abertas: abertas.length, vencidas: abertas.filter((r) => r.situacao === "vencida" || r.prazo.slice(0, 10) < hoje).length };
}

export function painelDoCiclo(dados: DadosPainelCiclo, hoje: string): PainelCiclo {
  return {
    planejamento: planejamentoDoPainel(dados.itens, hoje),
    preparatoria: preparatoriaDoPainel(dados.processos),
    licitacoes: licitacoesDoPainel(dados.licitacoes),
    contratos: contratosDoPainel(dados.contratos, hoje),
    controle: controleDoPainel(dados.recomendacoes, hoje),
  };
}
