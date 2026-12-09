// Leitura do prazo do contrato escrito em texto livre no TR ("12 meses", "1 (um) ano", "90 dias") e
// sugestão do fim da vigência. Sem dependências: também roda no formulário do contrato, no navegador.

export interface Prazo {
  quantidade: number;
  unidade: "dias" | "meses" | "anos";
}

const TRECHO = /(\d{1,4})\s*(?:\([^)]{0,40}\)\s*)?(dias?|m[eê]s(?:es)?|anos?)(?![a-zà-ú])/gi;

/**
 * Prazo informado no texto. Devolve `null` quando o texto não traz prazo ou traz mais de um
 * (por exemplo, vigência e prazo de entrega): nesse caso a data fica para quem confere o contrato.
 */
export function prazoDoTexto(texto: string | null | undefined): Prazo | null {
  const achados = [...(texto ?? "").matchAll(TRECHO)];
  if (achados.length !== 1) return null;
  const quantidade = Number(achados[0]![1]);
  const nome = achados[0]![2]!.toLowerCase();
  if (!(quantidade > 0)) return null;
  return { quantidade, unidade: nome.startsWith("d") ? "dias" : nome.startsWith("a") ? "anos" : "meses" };
}

/**
 * Data de fim sugerida: assinatura mais o prazo, no mesmo dia do mês de destino (ou no último dia dele,
 * quando o mês é mais curto). É só uma sugestão de preenchimento; o termo de contrato é que fixa a vigência.
 */
export function fimDaVigencia(assinatura: string, prazo: Prazo | null): string | null {
  if (!prazo || !/^\d{4}-\d{2}-\d{2}$/.test(assinatura)) return null;
  const inicio = new Date(`${assinatura}T00:00:00Z`);
  if (!Number.isFinite(inicio.getTime()) || inicio.toISOString().slice(0, 10) !== assinatura) return null;
  let fim: Date;
  if (prazo.unidade === "dias") {
    fim = new Date(inicio.getTime() + prazo.quantidade * 86_400_000);
  } else {
    const meses = prazo.unidade === "anos" ? prazo.quantidade * 12 : prazo.quantidade;
    const alvo = inicio.getUTCMonth() + meses;
    const ultimoDia = new Date(Date.UTC(inicio.getUTCFullYear(), alvo + 1, 0)).getUTCDate();
    fim = new Date(Date.UTC(inicio.getUTCFullYear(), alvo, Math.min(inicio.getUTCDate(), ultimoDia)));
  }
  const ano = fim.getUTCFullYear();
  return ano > 9999 ? null : fim.toISOString().slice(0, 10);
}
