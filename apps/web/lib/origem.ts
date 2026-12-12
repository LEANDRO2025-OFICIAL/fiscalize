// Defesa em profundidade contra CSRF além do SameSite=Lax: métodos que mudam estado só aceitam requisições
// same-origin. Compara Origin (ou, na falta, Referer) com o Host da própria requisição. Sem ambos, recusa.
const METODOS_SEGUROS = new Set(["GET", "HEAD", "OPTIONS"]);

export function origemPermitida(request: Request, permitidas: string[] = (process.env.ORIGENS_PERMITIDAS ?? "").split(",").map((s) => s.trim()).filter(Boolean)): boolean {
  if (METODOS_SEGUROS.has(request.method.toUpperCase())) return true;
  const h = request.headers;
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0]!.trim().toLowerCase();
  const declarada = h.get("origin") ?? h.get("referer");
  if (!declarada || declarada === "null") return false;
  let o: URL;
  try { o = new URL(declarada); } catch { return false; }
  if (host && o.host.toLowerCase() === host) return true;
  return permitidas.some((p) => p.toLowerCase() === o.origin.toLowerCase());
}

// Uso: const negado = exigirMesmaOrigem(request); if (negado) return negado;
export function exigirMesmaOrigem(request: Request): Response | null {
  if (origemPermitida(request)) return null;
  return Response.json({ erro: "Requisição não permitida." }, { status: 403 });
}

export function ipDaRequisicao(h: Headers): string | null {
  return (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "").split(",")[0]!.trim().slice(0, 100) || null;
}
