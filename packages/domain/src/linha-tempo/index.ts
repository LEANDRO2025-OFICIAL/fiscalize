// Linha do tempo do contrato (motor puro): ordena, agrupa por mês e marca marcos. Sem relógio: "hoje" vem por parâmetro.

export type TipoEventoLinha =
  | "assinatura" | "aditivo" | "medicao" | "recebimento" | "ocorrencia"
  | "penalidade" | "designacao" | "auditoria" | "vigencia";

export interface EventoLinha {
  tipo: TipoEventoLinha;
  /** AAAA-MM-DD ou ISO; só a parte AAAA-MM-DD é usada (sem deslocar o dia por fuso). */
  data: string;
  titulo: string;
  detalhe?: string;
  href?: string;
}

export interface ItemLinha extends EventoLinha {
  /** AAAA-MM-DD normalizada. */
  dia: string;
  marco: boolean;
  previsto: boolean;
}

export interface GrupoLinha {
  /** AAAA-MM */
  chave: string;
  /** "mmm/aaaa" em pt-BR, ex.: "mar/2026" */
  rotulo: string;
  itens: ItemLinha[];
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"] as const;

export function diaDe(data: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(data.trim());
  if (!m) return null;
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

export function rotuloMes(chave: string): string {
  const [a, m] = chave.split("-");
  return `${MESES[Number(m) - 1]}/${a}`;
}

const MARCOS: ReadonlySet<TipoEventoLinha> = new Set<TipoEventoLinha>(["assinatura", "aditivo", "vigencia"]);

export function montarLinhaTempo(eventos: EventoLinha[], hoje?: string): GrupoLinha[] {
  const hojeDia = hoje ? diaDe(hoje) : null;
  const itens: { item: ItemLinha; ordem: number }[] = [];
  eventos.forEach((e, ordem) => {
    const dia = diaDe(e.data);
    if (!dia) return;
    const previsto = e.tipo === "vigencia" && hojeDia != null && dia > hojeDia;
    itens.push({ item: { ...e, dia, marco: MARCOS.has(e.tipo), previsto }, ordem });
  });
  // Data decrescente; empate preserva a ordem de entrada (estável).
  itens.sort((a, b) => (a.item.dia < b.item.dia ? 1 : a.item.dia > b.item.dia ? -1 : a.ordem - b.ordem));
  const grupos: GrupoLinha[] = [];
  for (const { item } of itens) {
    const chave = item.dia.slice(0, 7);
    let g = grupos[grupos.length - 1];
    if (!g || g.chave !== chave) {
      g = { chave, rotulo: rotuloMes(chave), itens: [] };
      grupos.push(g);
    }
    g.itens.push(item);
  }
  return grupos;
}
