import { cadastrarContrato } from "@/lib/cadastrar-contrato";
import { exigirMesmaOrigem } from "@/lib/origem";
import { getSessao } from "@/lib/sessao";

export async function POST(request: Request) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  const corpo = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  return cadastrarContrato(sessao, corpo);
}
