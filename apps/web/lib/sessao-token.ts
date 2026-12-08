import { createHmac, timingSafeEqual } from "node:crypto";

export interface CorpoSessao { u: string; o: string; s: string; e: number }

const assinar = (corpo: string, segredo: string) => createHmac("sha256", segredo).update(corpo).digest("base64url");

export function emitirToken(c: CorpoSessao, segredo: string): string {
  const corpo = Buffer.from(JSON.stringify(c)).toString("base64url");
  return `${corpo}.${assinar(corpo, segredo)}`;
}

// Valida assinatura, expiração e presença do sid (cookies antigos sem sid são recusados: falha fechado).
export function lerToken(bruto: string | undefined, segredo: string, agoraS = Date.now() / 1000): CorpoSessao | null {
  const [corpo, assinatura, resto] = (bruto ?? "").split(".");
  if (!corpo || !assinatura || resto !== undefined) return null;
  const esperado = Buffer.from(assinar(corpo, segredo));
  const recebido = Buffer.from(assinatura);
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return null;
  try {
    const c = JSON.parse(Buffer.from(corpo, "base64url").toString()) as Partial<CorpoSessao>;
    if (typeof c.u !== "string" || typeof c.o !== "string" || typeof c.s !== "string" || !c.u || !c.o || !c.s) return null;
    if (typeof c.e !== "number" || !(c.e > agoraS)) return null;
    return { u: c.u, o: c.o, s: c.s, e: c.e };
  } catch {
    return null;
  }
}
