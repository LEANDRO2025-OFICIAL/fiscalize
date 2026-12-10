import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { comOrganizacao } from "@contratacao/db/client";
import { registrarEvento } from "@contratacao/db/auditoria";
import { contrato, contratoIndicador, medicaoIndicador } from "@contratacao/db/schema";
import { imr } from "@contratacao/domain";
import { PODE_GERIR_IMR, listarIndicadores } from "@/lib/imr";
import { exigirMesmaOrigem } from "@/lib/origem";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";

type Contexto = { params: Promise<{ id: string }> };
const NAO_ENCONTRADO = () => NextResponse.json({ erro: "Contrato não encontrado." }, { status: 404 });
const SEM_PERMISSAO = () => NextResponse.json({ erro: "Só o administrador e o controlador gerem os indicadores do IMR." }, { status: 403 });
const texto = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

type Corpo = { nome?: unknown; descricao?: unknown; meta?: unknown; peso?: unknown; faixas?: unknown; ativo?: unknown };
function validar(b: Corpo | null, parcial: boolean) {
  const out: { nome?: string; descricao?: string | null; meta?: string; peso?: string; faixas?: imr.Faixa[]; ativo?: boolean } = {};
  if (!b || typeof b !== "object") return { erro: "Corpo inválido." };
  if (!parcial || b.nome !== undefined) { out.nome = texto(b.nome, 160); if (!out.nome) return { erro: "Informe o nome do indicador." }; }
  if (!parcial || b.meta !== undefined) { out.meta = texto(b.meta, 400); if (!out.meta) return { erro: "Informe a meta do indicador." }; }
  if (b.descricao !== undefined) out.descricao = texto(b.descricao, 1000) || null;
  if (!parcial || b.peso !== undefined) {
    const p = typeof b.peso === "number" ? b.peso : Number(String(b.peso ?? "").replace(",", "."));
    if (!Number.isFinite(p) || p <= 0 || p > 99_999_999) return { erro: "O peso deve ser maior que zero." };
    out.peso = (Math.round(p * 100) / 100).toFixed(2);
    if (Number(out.peso) <= 0) return { erro: "O peso deve ser maior que zero." };
  }
  if (!parcial || b.faixas !== undefined) { const f = imr.validarFaixas(b.faixas); if (!f.ok) return { erro: f.erro }; out.faixas = f.faixas; }
  if (b.ativo !== undefined) { if (typeof b.ativo !== "boolean") return { erro: "Valor de ativo inválido." }; out.ativo = b.ativo; }
  return { dados: out };
}

export async function GET(_request: Request, { params }: Contexto) {
  const sessao = await getSessao();
  if (!PODE_GERIR_IMR.includes(sessao.papel)) return SEM_PERMISSAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADO();
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const [c] = await db.select({ id: contrato.id }).from(contrato).where(and(eq(contrato.id, id), eq(contrato.organizacaoId, sessao.organizacaoId)));
    if (!c) return NAO_ENCONTRADO();
    return NextResponse.json({ indicadores: await listarIndicadores(db, sessao.organizacaoId, id) });
  });
}

export async function POST(request: Request, { params }: Contexto) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_GERIR_IMR.includes(sessao.papel)) return SEM_PERMISSAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADO();
  const v = validar((await request.json().catch(() => null)) as Corpo | null, false);
  if (!v.dados) return NextResponse.json({ erro: v.erro }, { status: 422 });
  const d = v.dados;
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const org = sessao.organizacaoId;
    const [c] = await db.select({ id: contrato.id }).from(contrato).where(and(eq(contrato.id, id), eq(contrato.organizacaoId, org)));
    if (!c) return NAO_ENCONTRADO();
    const [novo] = await db.insert(contratoIndicador).values({ organizacaoId: org, contratoId: id, nome: d.nome!, descricao: d.descricao ?? null, meta: d.meta!, peso: d.peso!, faixas: d.faixas!, ativo: d.ativo ?? true }).returning({ id: contratoIndicador.id });
    await registrarEvento({ organizacaoId: org, tipo: "criacao", entidade: "contrato_indicador", entidadeId: novo!.id, atorId: sessao.usuarioId, payload: { contratoId: id, nome: d.nome, peso: d.peso, faixas: d.faixas } }, db);
    return NextResponse.json({ id: novo!.id }, { status: 201 });
  });
}

// Edita um indicador: ?indicador=<id>, corpo com os campos a mudar (inclui ativo).
export async function PATCH(request: Request, { params }: Contexto) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_GERIR_IMR.includes(sessao.papel)) return SEM_PERMISSAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADO();
  const indicadorId = new URL(request.url).searchParams.get("indicador") ?? "";
  if (!uuidValido(indicadorId)) return NextResponse.json({ erro: "Indicador inválido." }, { status: 422 });
  const v = validar((await request.json().catch(() => null)) as Corpo | null, true);
  if (!v.dados) return NextResponse.json({ erro: v.erro }, { status: 422 });
  if (Object.keys(v.dados).length === 0) return NextResponse.json({ erro: "Nada para alterar." }, { status: 422 });
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const org = sessao.organizacaoId;
    const onde = and(eq(contratoIndicador.id, indicadorId), eq(contratoIndicador.contratoId, id), eq(contratoIndicador.organizacaoId, org));
    const [antes] = await db.select({ id: contratoIndicador.id }).from(contratoIndicador).where(onde);
    if (!antes) return NextResponse.json({ erro: "Indicador não encontrado." }, { status: 404 });
    await db.update(contratoIndicador).set(v.dados).where(onde);
    await registrarEvento({ organizacaoId: org, tipo: "alteracao", entidade: "contrato_indicador", entidadeId: indicadorId, atorId: sessao.usuarioId, payload: { contratoId: id, ...v.dados } }, db);
    return NextResponse.json({ ok: true });
  });
}

// Remove só indicador sem apuração lançada; com apuração, desative (preserva o histórico das medições).
export async function DELETE(request: Request, { params }: Contexto) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_GERIR_IMR.includes(sessao.papel)) return SEM_PERMISSAO();
  const { id } = await params;
  if (!uuidValido(id)) return NAO_ENCONTRADO();
  const indicadorId = new URL(request.url).searchParams.get("indicador") ?? "";
  if (!uuidValido(indicadorId)) return NextResponse.json({ erro: "Indicador inválido." }, { status: 422 });
  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const org = sessao.organizacaoId;
    const onde = and(eq(contratoIndicador.id, indicadorId), eq(contratoIndicador.contratoId, id), eq(contratoIndicador.organizacaoId, org));
    const [existe] = await db.select({ nome: contratoIndicador.nome }).from(contratoIndicador).where(onde);
    if (!existe) return NextResponse.json({ erro: "Indicador não encontrado." }, { status: 404 });
    const [usado] = await db.select({ id: medicaoIndicador.id }).from(medicaoIndicador).where(and(eq(medicaoIndicador.indicadorId, indicadorId), eq(medicaoIndicador.organizacaoId, org))).limit(1);
    if (usado) return NextResponse.json({ erro: "O indicador já tem apuração em medição. Desative-o em vez de remover." }, { status: 409 });
    await db.delete(contratoIndicador).where(onde);
    await registrarEvento({ organizacaoId: org, tipo: "exclusao", entidade: "contrato_indicador", entidadeId: indicadorId, atorId: sessao.usuarioId, payload: { contratoId: id, nome: existe.nome } }, db);
    return NextResponse.json({ ok: true });
  });
}
