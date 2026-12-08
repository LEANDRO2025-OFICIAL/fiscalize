import { calcularSituacao } from "./situacao";
import { NOTA_REVISAO } from "./tipos";
import type { Determinacao, Faixa, Situacao } from "./tipos";

const ABERTA = (d: Determinacao) => d.status === "pendente" || d.status === "em_andamento";

export interface Contagem {
  total: number;
  abertas: number;
  vencidas: number;
}

export interface Proximo {
  id: string;
  deliberacao: string;
  item?: string;
  texto: string;
  responsavel: string;
  vencimento: string;
  diasRestantes: number;
  faixa: Faixa;
}

export interface Painel {
  porFaixa: Record<Faixa, number>;
  porTribunal: Record<string, Contagem>;
  porResponsavel: Record<string, Contagem>;
  proximos: Proximo[];
  percentualCumprido: number;
}

export const SEM_RESPONSAVEL = "Não informado";

function acumular(m: Record<string, Contagem>, k: string, d: Determinacao, s: Situacao) {
  const c = (m[k] ??= { total: 0, abertas: 0, vencidas: 0 });
  c.total++;
  if (ABERTA(d)) c.abertas++;
  if (s.faixa === "vencida") c.vencidas++;
}

export function painel(lista: readonly Determinacao[], hoje: string, feriados: readonly string[] = []): Painel {
  const porFaixa: Record<Faixa, number> = { vencida: 0, critica: 0, atencao: 0, ok: 0, sem_prazo: 0, concluida: 0 };
  const porTribunal: Record<string, Contagem> = {};
  const porResponsavel: Record<string, Contagem> = {};
  const candidatos: Proximo[] = [];
  let cumpridas = 0;
  let aplicaveis = 0;
  for (const d of lista) {
    const s = calcularSituacao(d, hoje, feriados);
    porFaixa[s.faixa]++;
    acumular(porTribunal, d.tribunal, d, s);
    acumular(porResponsavel, d.responsavel ?? SEM_RESPONSAVEL, d, s);
    if (d.status !== "nao_aplicavel") aplicaveis++;
    if (d.status === "cumprida") cumpridas++;
    if (ABERTA(d) && s.vencimento !== null && s.diasRestantes !== null) {
      candidatos.push({
        id: d.id,
        deliberacao: d.deliberacao,
        ...(d.item ? { item: d.item } : {}),
        texto: d.texto,
        responsavel: d.responsavel ?? SEM_RESPONSAVEL,
        vencimento: s.vencimento,
        diasRestantes: s.diasRestantes,
        faixa: s.faixa,
      });
    }
  }
  candidatos.sort((a, b) => a.vencimento.localeCompare(b.vencimento) || a.id.localeCompare(b.id));
  return {
    porFaixa,
    porTribunal,
    porResponsavel,
    proximos: candidatos.slice(0, 10),
    percentualCumprido: aplicaveis === 0 ? 0 : Math.round((cumpridas / aplicaveis) * 1000) / 10,
  };
}

export interface LinhaPlano {
  ordem: number;
  tribunal: string;
  deliberacao: string;
  item: string;
  tipo: Determinacao["tipo"];
  oQue: string;
  quem: string;
  ateQuando: string;
  faixa: Faixa;
  evidenciaExigida: string;
  evidenciasAnexadas: string[];
  observacao: string;
}

const EVIDENCIA: Record<Determinacao["tipo"], string> = {
  determinacao:
    "Comprovação documental do cumprimento (ato administrativo, processo, relatório) e ofício de resposta ao tribunal.",
  recomendacao: "Justificativa formal da adoção, ou da não adoção, da recomendação, com ato que a materialize.",
  ciencia: "Registro de ciência pelos setores envolvidos (despacho ou ata) e divulgação interna.",
};

const PESO: Record<Faixa, number> = { vencida: 0, critica: 1, atencao: 2, ok: 3, sem_prazo: 4, concluida: 5 };

export function planoDeAcao(lista: readonly Determinacao[], hoje: string, feriados: readonly string[] = []): LinhaPlano[] {
  const linhas = lista
    .filter(ABERTA)
    .map((d) => ({ d, s: calcularSituacao(d, hoje, feriados) }))
    .sort(
      (a, b) =>
        PESO[a.s.faixa] - PESO[b.s.faixa] ||
        (a.s.vencimento ?? "9999").localeCompare(b.s.vencimento ?? "9999") ||
        a.d.id.localeCompare(b.d.id),
    );
  return linhas.map(({ d, s }, i) => ({
    ordem: i + 1,
    tribunal: d.tribunal,
    deliberacao: d.deliberacao,
    item: d.item ?? "",
    tipo: d.tipo,
    oQue: d.texto,
    quem: d.responsavel ?? SEM_RESPONSAVEL,
    ateQuando: s.vencimento ?? "Sem prazo fixado",
    faixa: s.faixa,
    evidenciaExigida: EVIDENCIA[d.tipo],
    evidenciasAnexadas: [...d.evidencias],
    observacao:
      s.faixa === "vencida"
        ? `Prazo vencido há ${Math.abs(s.diasRestantes ?? 0)} dia(s); avaliar pedido de prorrogação ou justificativa. ${NOTA_REVISAO}`
        : NOTA_REVISAO,
  }));
}
