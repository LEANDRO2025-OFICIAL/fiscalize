import { type ItemPca, diasEntre } from "./tipos";

export type SituacaoPca = "no_prazo" | "atencao" | "atrasado" | "iniciado";

export interface RiscoItemPca {
  item: ItemPca;
  situacao: SituacaoPca;
  diasParaPrevista: number;
}

export interface RiscoPca {
  itens: RiscoItemPca[];
  percentualValorEmRisco: number;
  percentualItensIniciados: number;
  valorEmRisco: number;
  valorTotal: number;
  fundamento: string;
  aviso: string;
}

const ORDEM: Record<SituacaoPca, number> = { atrasado: 0, atencao: 1, no_prazo: 2, iniciado: 3 };
export const JANELA_ATENCAO_DIAS = 60;

export function riscoInexecucaoPca(itens: ItemPca[], hoje: string, janelaDias = JANELA_ATENCAO_DIAS): RiscoPca {
  const avaliados: RiscoItemPca[] = itens.map((item) => {
    const dias = diasEntre(hoje, item.dataPrevista);
    let situacao: SituacaoPca;
    if (item.processoIniciado) situacao = "iniciado";
    else if (dias < 0) situacao = "atrasado";
    else if (dias <= janelaDias) situacao = "atencao";
    else situacao = "no_prazo";
    return { item, situacao, diasParaPrevista: dias };
  });
  avaliados.sort(
    (a, b) =>
      ORDEM[a.situacao] - ORDEM[b.situacao] ||
      a.diasParaPrevista - b.diasParaPrevista ||
      b.item.valorEstimado - a.item.valorEstimado,
  );
  const valorTotal = itens.reduce((s, i) => s + i.valorEstimado, 0);
  const valorEmRisco = avaliados
    .filter((a) => a.situacao === "atrasado" || a.situacao === "atencao")
    .reduce((s, a) => s + a.item.valorEstimado, 0);
  const iniciados = avaliados.filter((a) => a.situacao === "iniciado").length;
  return {
    itens: avaliados,
    valorEmRisco,
    valorTotal,
    percentualValorEmRisco: valorTotal > 0 ? (valorEmRisco / valorTotal) * 100 : 0,
    percentualItensIniciados: itens.length > 0 ? (iniciados / itens.length) * 100 : 0,
    fundamento: "Lei 14.133/2021, art. 12, VII (PCA) e art. 18. Atenção: item sem processo iniciado a até 60 dias da data prevista (parâmetro configurável).",
    aviso: "Sinal para revisão. Requer revisão humana.",
  };
}
