import { diferencaDias, somarDias, somarDiasUteis } from "./datas";
import type { Determinacao, Situacao } from "./tipos";

export function calcularSituacao(
  det: Determinacao,
  hoje: string,
  feriados: readonly string[] = [],
): Situacao {
  const vencimento =
    det.prazoDias === null
      ? null
      : det.prazoEmDiasUteis
        ? somarDiasUteis(det.dataCiencia, det.prazoDias, feriados)
        : somarDias(det.dataCiencia, det.prazoDias);
  if (det.status === "cumprida" || det.status === "nao_aplicavel") {
    return { vencimento, diasRestantes: null, faixa: "concluida" };
  }
  if (vencimento === null) return { vencimento: null, diasRestantes: null, faixa: "sem_prazo" };
  const diasRestantes = diferencaDias(hoje, vencimento);
  const faixa =
    diasRestantes < 0 ? "vencida" : diasRestantes <= 7 ? "critica" : diasRestantes <= 30 ? "atencao" : "ok";
  return { vencimento, diasRestantes, faixa };
}
