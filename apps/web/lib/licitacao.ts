// Validação pura do cadastro de licitação (sem banco, sem Next). Rejeita, nunca trunca nem arredonda.
export const MODALIDADES = ["pregao", "concorrencia", "dispensa", "inexigibilidade", "leilao"] as const;
export const SITUACOES = ["aberta", "em_andamento", "homologada", "deserta", "cancelada", "arquivada"] as const;
export const CRITERIOS = ["menor_preco", "melhor_tecnica", "maior_lance_oferta"] as const;

export const LIMITE_NUMERO = 40;
export const LIMITE_OBJETO = 600;
export const LIMITE_EDITAL = 1000;
export const VALOR_MAXIMO = 1e12;

export type Modalidade = (typeof MODALIDADES)[number];
export type Situacao = (typeof SITUACOES)[number];
export type Criterio = (typeof CRITERIOS)[number];

export interface LicitacaoValida {
  numero: string;
  objeto: string;
  modalidade: Modalidade;
  situacao: Situacao;
  criterio: Criterio;
  /** Texto decimal com 2 casas ("1234.50") ou null quando não informado. */
  valorEstimado: string | null;
  dataAbertura: string;
  dataEncerramento: string;
  edital: string | null;
}

export type ResultadoLicitacao = { ok: true; dados: LicitacaoValida } | { ok: false; erro: string };

const DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
const VALOR = /^\d+(\.\d{1,2})?$/;

export function dataValida(s: string): boolean {
  const m = DATA.exec(s);
  if (!m) return false;
  const [a, me, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(a, me - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === me - 1 && dt.getUTCDate() === d;
}

function texto(v: unknown): string {
  return typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "";
}

function valorEstimado(v: unknown): { ok: true; valor: string | null } | { ok: false } {
  if (v === undefined || v === null || v === "") return { ok: true, valor: null };
  if (typeof v !== "string" && typeof v !== "number") return { ok: false };
  if (typeof v === "number" && !Number.isFinite(v)) return { ok: false };
  const s = String(v).trim();
  if (!VALOR.test(s)) return { ok: false };
  const n = Number(s);
  if (!(n > 0) || n > VALOR_MAXIMO) return { ok: false };
  return { ok: true, valor: n.toFixed(2) };
}

export function validarLicitacao(entrada: unknown): ResultadoLicitacao {
  const b = entrada && typeof entrada === "object" && !Array.isArray(entrada) ? (entrada as Record<string, unknown>) : null;
  if (!b) return { ok: false, erro: "Corpo da requisição inválido." };
  const falha = (erro: string): ResultadoLicitacao => ({ ok: false, erro });

  const numero = texto(b.numero);
  const objeto = texto(b.objeto);
  if (!numero || !objeto) return falha("Informe número e objeto da licitação.");
  if (numero.length > LIMITE_NUMERO) return falha(`O número deve ter no máximo ${LIMITE_NUMERO} caracteres.`);
  if (objeto.length > LIMITE_OBJETO) return falha(`O objeto deve ter no máximo ${LIMITE_OBJETO} caracteres.`);

  const modalidade = texto(b.modalidade);
  if (!(MODALIDADES as readonly string[]).includes(modalidade)) return falha("Modalidade inválida.");
  const criterio = texto(b.criterio);
  if (!(CRITERIOS as readonly string[]).includes(criterio)) return falha("Critério de julgamento inválido.");
  const situacao = texto(b.situacao) || "aberta";
  if (!(SITUACOES as readonly string[]).includes(situacao)) return falha("Situação inválida.");

  const valor = valorEstimado(b.valorEstimado);
  if (!valor.ok) return falha("Valor estimado inválido: use um número positivo com até 2 casas decimais.");

  const dataAbertura = texto(b.dataAbertura);
  const dataEncerramento = texto(b.dataEncerramento);
  if (!dataValida(dataAbertura)) return falha("Data de abertura inválida (use AAAA-MM-DD).");
  if (!dataValida(dataEncerramento)) return falha("Data de encerramento inválida (use AAAA-MM-DD).");
  if (dataEncerramento < dataAbertura) return falha("A data de encerramento não pode ser anterior à abertura.");

  const edital = texto(b.edital);
  if (edital.length > LIMITE_EDITAL) return falha(`O resumo ou link do edital deve ter no máximo ${LIMITE_EDITAL} caracteres.`);

  return {
    ok: true,
    dados: {
      numero, objeto, modalidade: modalidade as Modalidade, situacao: situacao as Situacao, criterio: criterio as Criterio,
      valorEstimado: valor.valor, dataAbertura, dataEncerramento, edital: edital || null,
    },
  };
}

/** Papéis que a API autoriza a cadastrar licitação (a tela usa a mesma lista). */
export const PAPEIS_CRIAR_LICITACAO = ["administrador", "controlador"] as const;
