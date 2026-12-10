// Apoio à prorrogação de contratos de serviços e fornecimentos contínuos (arts. 106 e 107 da Lei 14.133/2021).
// Puro e determinístico: datas AAAA-MM-DD, sem relógio interno ("hoje" vem de fora).
// Apoio à decisão: o sistema não atesta nada; o gestor confirma os requisitos fora dele.

export type JanelaProrrogacao = "antecipada" | "planejar" | "urgente" | "vencido";

export type Requisito = { id: string; texto: string; fonte: "art. 107" | "boa prática" };

export type EntradaProrrogacao = {
  /** Início da vigência (AAAA-MM-DD). */
  dataInicio: string;
  dataFimAtual: string;
  novaDataFim?: string | null;
  continuo: boolean;
  hoje: string;
};

export type ResultadoProrrogacao = {
  /** Anos entre o início e a vigência avaliada (nova data de fim, se informada; senão a atual), com 2 casas. */
  vigenciaTotalAnos: number;
  /** Início + 10 anos (marco em que o prazo decenal se completa). */
  limiteDecenal: string;
  /** Último dia que ainda cabe na vigência máxima decenal (limiteDecenal menos 1 dia). */
  novaDataFimMaxima: string;
  /** Verdadeiro se a nova data de fim informada passa de novaDataFimMaxima. */
  excedeDecenal: boolean;
  diasParaFim: number;
  janela: JanelaProrrogacao;
  requisitos: Requisito[];
  aviso: string | null;
};

export const AVISO_NAO_CONTINUO = "Prorrogação do art. 107 só para serviços e fornecimentos contínuos; confira a natureza do contrato.";

export const REQUISITOS_PRORROGACAO: readonly Requisito[] = [
  { id: "previsao-edital", texto: "Previsão de prorrogação no edital", fonte: "art. 107" },
  { id: "atesto-vantajosidade", texto: "Atesto da autoridade competente de que as condições e os preços permanecem vantajosos para a Administração", fonte: "art. 107" },
  { id: "pesquisa-precos", texto: "Pesquisa de preços atualizada", fonte: "boa prática" },
  { id: "disponibilidade-orcamentaria", texto: "Disponibilidade orçamentária", fonte: "boa prática" },
];

const RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function partes(d: string): [number, number, number] {
  const m = RE.exec(d);
  if (!m) throw new Error(`Data inválida (esperado AAAA-MM-DD): ${d}`);
  const [a, me, di] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(a, me - 1, di));
  if (t.getUTCFullYear() !== a || t.getUTCMonth() !== me - 1 || t.getUTCDate() !== di) throw new Error(`Data inválida: ${d}`);
  return [a, me, di];
}

const dias = (d: string) => { const [a, m, di] = partes(d); return Math.round(Date.UTC(a, m - 1, di) / 86400000); };
const iso = (n: number) => new Date(n * 86400000).toISOString().slice(0, 10);

/** Soma anos; 29/02 em ano sem bissexto cai em 28/02. */
export function somarAnos(data: string, anos: number): string {
  const [a, m, d] = partes(data);
  const alvo = a + anos;
  const ultimo = new Date(Date.UTC(alvo, m, 0)).getUTCDate();
  return `${String(alvo).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}

export function janelaPorDias(diasParaFim: number): JanelaProrrogacao {
  if (diasParaFim < 0) return "vencido";
  if (diasParaFim <= 60) return "urgente";
  if (diasParaFim <= 180) return "planejar";
  return "antecipada";
}

export function avaliarProrrogacao(e: EntradaProrrogacao): ResultadoProrrogacao {
  const limiteDecenal = somarAnos(e.dataInicio, 10);
  const novaDataFimMaxima = iso(dias(limiteDecenal) - 1);
  const alvo = e.novaDataFim || e.dataFimAtual;
  const vigenciaTotalAnos = Math.round(((dias(alvo) - dias(e.dataInicio) + 1) / 365.25) * 100) / 100;
  const diasParaFim = dias(e.dataFimAtual) - dias(e.hoje);
  return {
    vigenciaTotalAnos,
    limiteDecenal,
    novaDataFimMaxima,
    excedeDecenal: dias(alvo) > dias(novaDataFimMaxima),
    diasParaFim,
    janela: janelaPorDias(diasParaFim),
    requisitos: REQUISITOS_PRORROGACAO.map((r) => ({ ...r })),
    aviso: e.continuo ? null : AVISO_NAO_CONTINUO,
  };
}

/** Presunção usada quando o cadastro não tem campo próprio: serviço é tratado como contínuo (confira). */
export function presumirContinuo(categoria: string): boolean {
  return categoria === "servico";
}

/**
 * Resolve o caráter contínuo do contrato: o campo do cadastro vale quando informado (true ou false);
 * só quando é nulo ou indefinido cai na presunção por categoria, marcada como presumida.
 */
export function resolverContinuo(continuo: boolean | null | undefined, categoria: string): { continuo: boolean; presumido: boolean } {
  if (continuo === true || continuo === false) return { continuo, presumido: false };
  return { continuo: presumirContinuo(categoria), presumido: true };
}
