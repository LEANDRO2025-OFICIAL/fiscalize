import { exigirMesmaOrigem } from "@/lib/origem";
import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, desc, ne } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { sessaoAtiva, usuario } from "@contratacao/db/schema";
import { getSessao, origemDaRequisicao } from "@/lib/sessao";

const PODE_VER = ["administrador", "controlador"];

// GET - lista sessões ativas da organização
export async function GET(_request: Request) {
  const sessao = await getSessao();
  if (!PODE_VER.includes(sessao.papel)) {
    return NextResponse.json({ erro: "Sem permissão para visualizar sessões." }, { status: 403 });
  }
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const sessoes = await db
      .select({
        id: sessaoAtiva.id,
        usuarioId: sessaoAtiva.usuarioId,
        nomeUsuario: usuario.nome,
        ip: sessaoAtiva.ip,
        userAgent: sessaoAtiva.userAgent,
        ativo: sessaoAtiva.ativo,
        criadoEm: sessaoAtiva.criadoEm,
        ultimoAcesso: sessaoAtiva.ultimoAcesso,
      })
      .from(sessaoAtiva)
      .leftJoin(usuario, eq(usuario.id, sessaoAtiva.usuarioId))
      .where(and(eq(sessaoAtiva.organizacaoId, sessao.organizacaoId), eq(sessaoAtiva.ativo, true)))
      .orderBy(desc(sessaoAtiva.ultimoAcesso));
    return NextResponse.json({ sessoes });
  });
}

// POST - registra uma sessão ativa. Só administrador; ip/user-agent vêm da requisição, usuário da sessão e o token é gerado no servidor.
export async function POST(request: Request) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (sessao.papel !== "administrador") return NextResponse.json({ erro: "Sem permissão." }, { status: 403 });
  const { ip, userAgent } = await origemDaRequisicao();
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    // Marca as outras sessões do mesmo usuário como inativas (a sessão corrente é preservada).
    await db.update(sessaoAtiva)
      .set({ ativo: false })
      .where(and(eq(sessaoAtiva.usuarioId, sessao.usuarioId), eq(sessaoAtiva.ativo, true), ne(sessaoAtiva.id, sessao.sid)));

    const [nova] = await db.insert(sessaoAtiva).values({
      organizacaoId: sessao.organizacaoId,
      usuarioId: sessao.usuarioId,
      tokenHash: createHash("sha256").update(randomBytes(32)).digest("hex"),
      ip,
      userAgent,
    }).returning({ id: sessaoAtiva.id });

    return NextResponse.json({ id: nova!.id }, { status: 201 });
  });
}
