import { PERGUNTAS, REGRAS, type PerguntaFluxo, type RegraConhecida } from "./base";

export const AVISO_DIAGNOSTICO =
  "Resposta de apoio. Confira no manual vigente do TCE; a responsabilidade pela remessa é do gestor.";

export interface Diagnostico {
  regras: RegraConhecida[];
  perguntas: PerguntaFluxo[];
  naoReconhecido: string[];
  aviso: string;
}

export const normalizar = (s: string): string =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const STOP = new Set(["que", "com", "para", "por", "uma", "dos", "das", "nao", "como", "onde", "qual", "quando", "esta", "isso", "mais", "sem"]);

const tokens = (s: string): string[] =>
  normalizar(s).split(/[^a-z0-9]+/).filter((t) => t.length >= 2 && !STOP.has(t));

const casa = (a: string, b: string): boolean =>
  a === b || (a.length >= 5 && b.length >= 5 && a.slice(0, 5) === b.slice(0, 5));

const ALIAS: Record<string, string> = { "FR 799": "CON642" };

export function detectarCodigos(texto: string): string[] {
  const achados: string[] = [];
  const add = (c: string) => { if (!achados.includes(c)) achados.push(c); };
  for (const m of texto.matchAll(/\bCON\s?(\d{3})\b/gi)) add(`CON${m[1]}`);
  if (/\bHTTP\s?(?:status\s?)?400\b/i.test(texto)) add("HTTP 400");
  for (const m of texto.matchAll(/\bCO\s?(\d{4})\b/gi)) add(`CO ${m[1]}`);
  for (const m of texto.matchAll(/\bFR\s?(\d+)\b/gi)) add(`FR ${m[1]}`);
  return achados;
}

export function rankearPerguntas(texto: string, limite = 3): PerguntaFluxo[] {
  const tt = tokens(texto);
  if (tt.length === 0) return [];
  return PERGUNTAS
    .map((q, i) => {
      const kws = q.palavrasChave.map(normalizar);
      const score = kws.filter((k) => tt.some((t) => casa(t, k))).length;
      return { q, score, i };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, limite)
    .map((x) => x.q);
}

export function diagnosticar(textoColado: string): Diagnostico {
  const regras: RegraConhecida[] = [];
  const naoReconhecido: string[] = [];
  for (const c of detectarCodigos(textoColado)) {
    const alvo = ALIAS[c] ?? c;
    const regra = REGRAS.find((x) => x.codigo === alvo);
    if (regra) {
      if (!regras.includes(regra)) regras.push(regra);
    } else naoReconhecido.push(c);
  }
  const perguntas = regras.length === 0 ? rankearPerguntas(textoColado) : [];
  return { regras, perguntas, naoReconhecido, aviso: AVISO_DIAGNOSTICO };
}
