// Elos do ciclo da contratação: item do PCA → processo da fase preparatória → licitação → contrato →
// medições. Sem sessão nem banco: a carga (ciclo-carga.ts) entrega os registros e esta função monta a faixa.

export type ChaveElo = "pca" | "processo" | "licitacao" | "contrato" | "medicoes";

export interface DadosCiclo {
  item: { id: string; objeto: string; exercicioId: string; ano: number } | null;
  processo: { id: string; objeto: string } | null;
  licitacao: { id: string; numero: string } | null;
  contrato: { id: string; numero: string } | null;
  /** Quantidade de medições do contrato; `null` quando não há contrato. */
  medicoes: number | null;
}

export interface EloCiclo {
  chave: ChaveElo;
  rotulo: string;
  /** O que existe neste elo, ou o aviso de que ele ainda não existe. */
  texto: string;
  /** Destino do elo; `null` quando o registro não existe ou quando é a própria página. */
  href: string | null;
  existe: boolean;
  atual: boolean;
}

const resumir = (texto: string, max = 70) => (texto.length > max ? `${texto.slice(0, max - 1).trimEnd()}…` : texto);

/** A faixa sempre traz os cinco elos, na ordem do ciclo; o que não existe aparece sem link. */
export function elosDoCiclo(dados: DadosCiclo, atual: ChaveElo): EloCiclo[] {
  const { item, processo, licitacao, contrato, medicoes } = dados;
  const elos: Omit<EloCiclo, "atual" | "existe">[] = [
    { chave: "pca", rotulo: "Item do PCA", texto: item ? `PCA ${item.ano} · ${resumir(item.objeto)}` : "Sem item do PCA vinculado",
      href: item ? `/planejamento/${item.exercicioId}#item-${item.id}` : null },
    { chave: "processo", rotulo: "Fase preparatória", texto: processo ? resumir(processo.objeto) : "Sem processo vinculado",
      href: processo ? `/fase-preparatoria/${processo.id}` : null },
    { chave: "licitacao", rotulo: "Licitação", texto: licitacao ? licitacao.numero : "Ainda não vinculada",
      href: licitacao ? `/licitacoes/${licitacao.id}` : null },
    { chave: "contrato", rotulo: "Contrato", texto: contrato ? contrato.numero : "Ainda não gerado",
      href: contrato ? `/contratos/${contrato.id}` : null },
    { chave: "medicoes", rotulo: "Medições",
      texto: !contrato ? "Dependem do contrato" : !medicoes ? "Nenhuma medição" : medicoes === 1 ? "1 medição" : `${medicoes} medições`,
      href: contrato ? `/contratos/${contrato.id}#medicoes` : null },
  ];
  return elos.map((e) => ({ ...e, existe: e.href !== null, atual: e.chave === atual, href: e.chave === atual ? null : e.href }));
}
