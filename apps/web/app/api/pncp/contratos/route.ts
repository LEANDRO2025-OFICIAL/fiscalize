import { exigirMesmaOrigem } from "@/lib/origem";
import { NextResponse } from "next/server";
import { and, eq, isNotNull } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { contrato } from "@contratacao/db/schema";
import { getSessao } from "@/lib/sessao";
import { cadastrarContrato } from "@/lib/cadastrar-contrato";
import { buscarContratosPncp, ErroContratosPncp } from "@/lib/pncp-contratos";

const PODE_IMPORTAR = ["administrador", "controlador"];

export async function POST(request: Request) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!PODE_IMPORTAR.includes(sessao.papel)) {
    return NextResponse.json({ erro: "Sem permissão para importar do PNCP." }, { status: 403 });
  }

  if (request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) {
    const formulario = await request.formData().catch(() => null);
    const resposta = await cadastrarContrato(sessao, { importarPncp: true, pncp: formulario?.get("pncpNumeroControle") });
    if (resposta.status !== 201) return resposta;
    const { id } = await resposta.json();
    return NextResponse.redirect(new URL(`/contratos/${id}`, request.url), 303);
  }

  const corpo = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const resposta = await cadastrarContrato(sessao, {
    importarPncp: true, pncp: corpo?.pncpNumeroControle,
    ...(corpo && Object.hasOwn(corpo, "continuo") && { continuo: corpo.continuo }),
    ...(corpo && Object.hasOwn(corpo, "reforma") && { reforma: corpo.reforma }),
  });
  if (resposta.status !== 201) return resposta;
  const { id } = await resposta.json();
  return NextResponse.json({ id, origem: "pncp", status: "importado" }, { status: 201 });
}

export async function GET(request: Request) {
  const sessao = await getSessao();
  const { searchParams } = new URL(request.url);
  if (searchParams.has("cnpj") || searchParams.has("ano") || searchParams.has("pagina")) {
    if (![...PODE_IMPORTAR, "fiscal"].includes(sessao.papel)) {
      return NextResponse.json({ erro: "Sem permissão para consultar contratos do PNCP." }, { status: 403 });
    }
    try {
      return NextResponse.json(await buscarContratosPncp(searchParams));
    } catch (erro) {
      if (!(erro instanceof ErroContratosPncp)) throw erro;
      return NextResponse.json({ erro: erro.message }, { status: erro.status });
    }
  }

  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const contratos = await db.select().from(contrato)
      .where(and(eq(contrato.organizacaoId, sessao.organizacaoId), isNotNull(contrato.pncpNumeroControle)))
      .orderBy(contrato.numero);
    return NextResponse.json({ contratos: contratos.filter((c) => c.pncpNumeroControle) });
  });
}
