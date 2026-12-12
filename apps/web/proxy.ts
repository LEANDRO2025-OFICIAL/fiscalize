import { NextResponse, type NextRequest } from "next/server";
import { criarLimitePortal } from "@/lib/limite-transparencia";
import { ipDaRequisicao } from "@/lib/origem";

const limitar = criarLimitePortal();

export function proxy(request: NextRequest) {
  const aguardar = limitar(ipDaRequisicao(request.headers));
  if (aguardar) {
    return new NextResponse("Muitas consultas. Tente novamente em instantes.", {
      status: 429,
      headers: { "Retry-After": String(aguardar), "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const resposta = NextResponse.next();
  resposta.headers.set("Cache-Control", "private, max-age=30, must-revalidate");
  return resposta;
}

export const config = { matcher: "/transparencia/:path*" };
