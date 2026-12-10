// Lógica pura da busca global: validação do termo, escape para ILIKE e destaque.

export const BUSCA_MIN = 2;
export const BUSCA_MAX = 80;

/** Aparar espaços e validar tamanho. Retorna null se o termo for inválido. */
export function normalizarTermo(bruto: unknown): string | null {
  if (typeof bruto !== "string") return null;
  const termo = bruto.trim().replace(/\s+/g, " ");
  if (termo.length < BUSCA_MIN || termo.length > BUSCA_MAX) return null;
  return termo;
}

/** Escapa \, % e _ para uso literal em LIKE/ILIKE (escape padrão: barra invertida). */
export function escaparLike(termo: string): string {
  return termo.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Remove acentos e baixa a caixa, caractere a caractere (mantém a correspondência de índices). */
function dobrarChar(c: string): string {
  return c.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function semAcento(texto: string): string {
  return Array.from(texto).map(dobrarChar).join("");
}

/** Padrão ILIKE (já escapado) sem acento e em minúsculas, para comparar com colunas dobradas no SQL. */
export function padraoLike(termo: string): string {
  return `%${escaparLike(semAcento(termo))}%`;
}

export const ACENTOS = "áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ";
export const SEM_ACENTOS = "aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN";

export type Trecho = { texto: string; destaque: boolean };

/** Divide o texto em trechos, marcando as ocorrências do termo (sem acento, sem caixa). */
export function destacar(texto: string, termo: string): Trecho[] {
  const alvo = Array.from(semAcento(termo));
  if (!texto) return [];
  if (!alvo.length) return [{ texto, destaque: false }];
  const chars = Array.from(texto);
  const dobrado: string[] = [];
  const origem: number[] = [];
  chars.forEach((c, i) => {
    for (const d of Array.from(dobrarChar(c))) { dobrado.push(d); origem.push(i); }
  });
  const marcado = new Array<boolean>(chars.length).fill(false);
  for (let i = 0; i + alvo.length <= dobrado.length;) {
    if (alvo.every((a, j) => dobrado[i + j] === a)) {
      for (let j = 0; j < alvo.length; j++) marcado[origem[i + j]!] = true;
      i += alvo.length;
    } else i++;
  }
  const saida: Trecho[] = [];
  chars.forEach((c, i) => {
    const ultimo = saida[saida.length - 1];
    if (ultimo && ultimo.destaque === marcado[i]) ultimo.texto += c;
    else saida.push({ texto: c, destaque: marcado[i]! });
  });
  return saida;
}

/** Recorta uma janela do texto em torno da primeira ocorrência do termo. */
export function trecho(texto: string, termo: string, tamanho = 140): string {
  const limpo = texto.replace(/\s+/g, " ").trim();
  const chars = Array.from(limpo);
  if (chars.length <= tamanho) return limpo;
  const partes = destacar(limpo, termo);
  let pos = 0;
  for (const p of partes) {
    if (p.destaque) break;
    pos += Array.from(p.texto).length;
  }
  const inicio = Math.max(0, Math.min(pos - Math.floor(tamanho / 3), chars.length - tamanho));
  const fim = Math.min(chars.length, inicio + tamanho);
  return `${inicio > 0 ? "…" : ""}${chars.slice(inicio, fim).join("")}${fim < chars.length ? "…" : ""}`;
}
