import type { BaseDeliberacao, Determinacao, TipoItem } from "./tipos";

const UNIDADES: Record<string, number> = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8,
  nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15,
  dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40,
  cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100,
  duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600,
  setecentos: 700, oitocentos: 800, novecentos: 900,
};

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function numeroPorExtenso(texto: string): number | null {
  const t = semAcento(texto.trim());
  if (/^\d{1,4}$/.test(t)) return Number(t);
  const partes = t.split(/\s+/).filter((p) => p !== "e");
  if (partes.length === 0) return null;
  let soma = 0;
  for (const p of partes) {
    const v = UNIDADES[p];
    if (v === undefined) return null;
    soma += v;
  }
  return soma;
}

const PALAVRA = "[a-zA-ZçãõáéíóúâêôÇÃÕÁÉÍÓÚÂÊÔ]+";
const PRAZO_RE = new RegExp(
  `(?:prazo(?:\\s+(?:máximo|improrrogável))?\\s+(?:de|até)|em\\s+até)\\s+(?:até\\s+)?(\\d{1,4}|${PALAVRA}(?:\\s+e\\s+${PALAVRA})*)\\s*(?:\\(([^)]*)\\))?\\s*(dias\\s+úteis|dias\\s+corridos|dias|dia)\\b`,
  "iu",
);

export function extrairPrazo(texto: string): { dias: number; uteis: boolean } | null {
  const m = PRAZO_RE.exec(texto);
  if (!m) return null;
  const dias = numeroPorExtenso(m[1] ?? "") ?? numeroPorExtenso(m[2] ?? "");
  if (dias === null || dias <= 0) return null;
  return { dias, uteis: /úteis/i.test(m[3] ?? "") };
}

const ORGAO = "(?:Secretaria|Controladoria|Procuradoria|Departamento|Prefeitura|Município|Fundo|Gabinete)";
const RESP_RE = new RegExp(
  `(?<!\\p{L})(?:[àÀ]|[aA]o|[àÀ]s|[aA]os)\\s+(${ORGAO}(?:-[\\p{L}]+)?(?:\\s+(?:de|da|do|dos|das|e)\\s+[A-ZÀ-Ú][\\p{L}-]*|\\s+[A-ZÀ-Ú][\\p{L}-]*)*)`,
  "u",
);

export function extrairResponsavel(texto: string): string | undefined {
  const m = RESP_RE.exec(texto);
  return m?.[1]?.trim();
}

const VERBO_RE = /^(determinar|recomendar|dar\s+ci[êe]ncia|cientificar|alertar)\b/i;

function tipoDoVerbo(v: string): TipoItem {
  const s = semAcento(v);
  return s.startsWith("determinar") ? "determinacao" : s.startsWith("recomendar") ? "recomendacao" : "ciencia";
}

const MARCADOR_RE = /^\s*(?:(\d+(?:\.\d+)+|\d+\.)\.?|([IVXLC]+)\s*[-–—.]|([a-z])\))\s+(.*)$/;

interface Item {
  num: string;
  depth: number;
  texto: string;
  parent: number;
  tipo: TipoItem | null;
}

function lerItens(texto: string): Item[] {
  const itens: Item[] = [];
  let ultimaNum = 1;
  for (const linha of texto.split(/\r?\n/)) {
    const m = MARCADOR_RE.exec(linha);
    if (m) {
      const num = (m[1] ?? m[2] ?? `${m[3]})`).replace(/\.$/, "");
      let depth: number;
      if (m[1]) {
        depth = num.split(".").length;
        ultimaNum = depth;
      } else if (m[2]) depth = 1;
      else depth = ultimaNum + 1;
      let parent = -1;
      for (let i = itens.length - 1; i >= 0; i--) {
        if ((itens[i] as Item).depth < depth) {
          parent = i;
          break;
        }
      }
      const corpo = (m[4] ?? "").trim();
      const v = VERBO_RE.exec(corpo);
      itens.push({ num, depth, texto: corpo, parent, tipo: v ? tipoDoVerbo(v[1] ?? "") : null });
    } else if (itens.length > 0 && linha.trim()) {
      const u = itens[itens.length - 1] as Item;
      u.texto = `${u.texto} ${linha.trim()}`;
    }
  }
  return itens;
}

export function extrairItensDeDeliberacao(texto: string, base: BaseDeliberacao): Determinacao[] {
  const itens = lerItens(texto);
  const ancestral = (i: number): number => {
    let p = (itens[i] as Item).parent;
    while (p >= 0 && (itens[p] as Item).tipo === null) p = (itens[p] as Item).parent;
    return p;
  };
  const emitidos: { idx: number; det: Determinacao; filho: boolean }[] = [];
  itens.forEach((it, idx) => {
    let tipo = it.tipo;
    let pai: Item | undefined;
    if (tipo === null) {
      const a = ancestral(idx);
      if (a < 0) return;
      pai = itens[a] as Item;
      tipo = pai.tipo;
    }
    if (tipo === null) return;
    const proprio = it.tipo !== null;
    const prazo = tipo === "ciencia" ? null : (extrairPrazo(it.texto) ?? (pai ? extrairPrazo(pai.texto) : null));
    const responsavel = extrairResponsavel(it.texto) ?? (pai ? extrairResponsavel(pai.texto) : undefined);
    const det: Determinacao = {
      id: `${base.tribunal}|${base.processo}|${base.deliberacao}|${it.num}`,
      tribunal: base.tribunal,
      processo: base.processo,
      deliberacao: base.deliberacao,
      item: it.num,
      dataCiencia: base.dataCiencia,
      prazoDias: prazo ? prazo.dias : null,
      tipo,
      texto: it.texto,
      status: "pendente",
      evidencias: [],
    };
    if (prazo?.uteis) det.prazoEmDiasUteis = true;
    if (responsavel) det.responsavel = responsavel;
    emitidos.push({ idx, det, filho: !proprio });
  });
  const comFilhos = new Set<number>();
  for (const e of emitidos) if (e.filho) comFilhos.add(ancestral(e.idx));
  return emitidos
    .filter((e) => !(comFilhos.has(e.idx) && (itens[e.idx] as Item).texto.endsWith(":")))
    .map((e) => e.det);
}
