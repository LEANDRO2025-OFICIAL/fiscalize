import { paraCentavos } from "../aditivos";
import { brl, diasEntre } from "../planejamento/tipos";

export const TITULO_ENCERRAMENTO = "Encerramento do contrato";

export const ROTULO_SITUACAO_ENCERRAMENTO = {
  ok: "OK",
  pendente: "Pendente",
  nao_se_aplica: "Não se aplica",
} as const;

export interface ItemChecklistEncerramento {
  chave: "recebimento" | "medicoes" | "saldo" | "obrigacoes" | "ocorrencias" | "penalidades" | "garantia" | "determinacoes";
  rotulo: string;
  situacao: keyof typeof ROTULO_SITUACAO_ENCERRAMENTO;
  detalhe: string;
}

export interface DadosChecklistEncerramento {
  valorGlobal: string | number;
  recebimentos: ReadonlyArray<{ situacao: string; medicaoId: string | null }>;
  medicoes: ReadonlyArray<{ situacao: string; valorLiquido: string | number }>;
  obrigacoesPendentes: number;
  ocorrencias: ReadonlyArray<{ status: string }>;
  penalidades: ReadonlyArray<{ situacao: string }>;
  garantias: ReadonlyArray<{ situacao: string }>;
  determinacoes: ReadonlyArray<{ situacao: string }>;
}

export function exibirChecklistEncerramento(contrato: { situacao: string; dataFim: string }, hoje: string): boolean {
  return contrato.situacao === "encerrado" || diasEntre(hoje, contrato.dataFim) <= 60;
}

export function checklistEncerramento(dados: DadosChecklistEncerramento): ItemChecklistEncerramento[] {
  // O cadastro usa o recebimento conforme como base da minuta definitiva. Só vale aqui para o contrato inteiro.
  const recebimentoConforme = dados.recebimentos.some((r) => r.situacao === "conforme" && r.medicaoId === null);
  const medicoesPendentes = dados.medicoes.filter((m) => m.situacao !== "aprovada" && m.situacao !== "rejeitada").length;
  const medidoLiquido = dados.medicoes.reduce((total, m) =>
    m.situacao === "aprovada" ? total + paraCentavos(m.valorLiquido) : total, 0);
  const saldo = (paraCentavos(dados.valorGlobal) - medidoLiquido) / 100;
  const abertas = dados.ocorrencias.filter((o) => o.status === "aberta").length;
  const emAndamento = dados.penalidades.filter((p) => p.situacao === "sugerida" || p.situacao === "aprovada").length;
  const vigentes = dados.garantias.filter((g) => g.situacao === "vigente").length;
  const determinacoesPendentes = dados.determinacoes.filter((d) => d.situacao !== "atendida").length;
  const obrigacoes = dados.obrigacoesPendentes;

  return [
    {
      chave: "recebimento", rotulo: "Recebimento definitivo",
      situacao: recebimentoConforme ? "ok" : "pendente",
      detalhe: recebimentoConforme
        ? "Recebimento conforme do contrato registrado. Confira o termo definitivo assinado."
        : "Falta registrar um recebimento conforme para o contrato.",
    },
    {
      chave: "medicoes", rotulo: "Medições",
      situacao: medicoesPendentes ? "pendente" : "ok",
      detalhe: medicoesPendentes
        ? `Medições em rascunho ou submetidas: ${medicoesPendentes}.`
        : dados.medicoes.length ? "Todas as medições foram aprovadas ou rejeitadas." : "Nenhuma medição registrada.",
    },
    {
      chave: "saldo", rotulo: "Saldo do contrato", situacao: "ok",
      detalhe: `${brl(saldo)} (informativo). Valor global menos o líquido das medições aprovadas.`,
    },
    {
      chave: "obrigacoes", rotulo: "Obrigações",
      situacao: obrigacoes ? "pendente" : "ok",
      detalhe: obrigacoes ? `Obrigações a conferir manualmente: ${obrigacoes}. O cadastro atual não registra a baixa.` : "Nenhuma obrigação pendente de conferência.",
    },
    {
      chave: "ocorrencias", rotulo: "Ocorrências",
      situacao: abertas ? "pendente" : "ok",
      detalhe: abertas ? `Ocorrências abertas: ${abertas}.` : "Nenhuma ocorrência aberta.",
    },
    {
      chave: "penalidades", rotulo: "Penalidades",
      situacao: emAndamento ? "pendente" : "ok",
      detalhe: emAndamento ? `Penalidades em andamento: ${emAndamento}.` : "Nenhuma penalidade em andamento.",
    },
    {
      chave: "garantia", rotulo: "Garantia contratual",
      situacao: vigentes ? "pendente" : dados.garantias.length ? "ok" : "nao_se_aplica",
      detalhe: vigentes ? `Garantias a liberar ou executar: ${vigentes}.`
        : dados.garantias.length ? "Garantias registradas já liberadas ou executadas." : "Nenhuma garantia contratual registrada.",
    },
    {
      chave: "determinacoes", rotulo: "Determinações de controle",
      situacao: determinacoesPendentes ? "pendente" : dados.determinacoes.length ? "ok" : "nao_se_aplica",
      detalhe: determinacoesPendentes ? `Determinações vinculadas pendentes: ${determinacoesPendentes}.`
        : dados.determinacoes.length ? "Todas as determinações vinculadas foram atendidas." : "Nenhum vínculo registrado entre determinações e o contrato.",
    },
  ];
}
