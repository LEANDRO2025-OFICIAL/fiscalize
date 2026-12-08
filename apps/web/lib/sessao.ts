import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { segredoDeSessao } from "@contratacao/db/config-segura";
import { sessaoAtiva, usuario } from "@contratacao/db/schema";
import { emitirToken, lerToken } from "@/lib/sessao-token";

export interface Sessao {
  usuarioId: string;
  organizacaoId: string;
  papel: "administrador" | "controlador" | "fiscal" | "fornecedor" | "leitor";
  sid: string;
}

const COOKIE = "sessao";
const DURACAO_S = 8 * 60 * 60;

// IP e user-agent confiáveis: lidos dos cabeçalhos da requisição no servidor, nunca do corpo.
export async function origemDaRequisicao() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "").split(",")[0]!.trim().slice(0, 100) || null;
  const userAgent = (h.get("user-agent") ?? "").slice(0, 500) || null;
  return { ip, userAgent };
}

// Cookie assinado (HMAC-SHA256) com sid: o servidor guarda a sessão em sessao_ativa e pode revogá-la (ativo=false).
export async function criarSessao(usuarioId: string, organizacaoId: string) {
  const sid = randomUUID();
  const { ip, userAgent } = await origemDaRequisicao();
  await comOrganizacao(organizacaoId, async (tx) => {
    await tx.insert(sessaoAtiva).values({ id: sid, organizacaoId, usuarioId, tokenHash: createHash("sha256").update(randomBytes(32)).digest("hex"), ip, userAgent });
  });
  const token = emitirToken({ u: usuarioId, o: organizacaoId, s: sid, e: Math.floor(Date.now() / 1000) + DURACAO_S }, segredoDeSessao());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: DURACAO_S,
  });
}

async function ler() {
  return lerToken((await cookies()).get(COOKIE)?.value, segredoDeSessao());
}

// Logout revoga também no servidor (melhor esforço: o cookie é apagado de qualquer forma).
export async function encerrarSessao() {
  const t = await ler().catch(() => null);
  if (t) await comOrganizacao(t.o, (tx) => tx.update(sessaoAtiva).set({ ativo: false }).where(and(eq(sessaoAtiva.id, t.s), eq(sessaoAtiva.usuarioId, t.u)))).catch(() => undefined);
  (await cookies()).delete(COOKIE);
}

// O órgão vem do cookie assinado; o RLS só devolve o usuário/sessão se pertencerem a esse órgão.
// A cada chamada: sessão precisa estar ativa (revogável) e o usuário precisa existir; o papel é relido do banco.
export async function getSessao(): Promise<Sessao> {
  const t = await ler();
  if (!t) redirect("/login");
  const [u] = await comOrganizacao(t.o, (tx) =>
    tx
      .select({ id: usuario.id, organizacaoId: usuario.organizacaoId, papel: usuario.papel })
      .from(usuario)
      .innerJoin(sessaoAtiva, and(eq(sessaoAtiva.usuarioId, usuario.id), eq(sessaoAtiva.id, t.s), eq(sessaoAtiva.ativo, true)))
      .where(eq(usuario.id, t.u)),
  );
  if (!u) redirect("/login");
  return { usuarioId: u.id, organizacaoId: u.organizacaoId, papel: u.papel, sid: t.s };
}

export function exigirPapel(sessao: Sessao, permitidos: readonly string[]): Sessao {
  if (!permitidos.includes(sessao.papel)) throw new Error("acesso negado");
  return sessao;
}
