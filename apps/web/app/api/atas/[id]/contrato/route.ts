import { registro } from "@/lib/ata-validacao";
import { comAcessoAtas } from "@/lib/atas";
import { cadastrarContrato } from "@/lib/cadastrar-contrato";
import { exigirMesmaOrigem } from "@/lib/origem";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const negado = exigirMesmaOrigem(request);
  if (negado) return negado;
  const { id } = await params;
  return comAcessoAtas(async (sessao) => cadastrarContrato(sessao, registro(await request.json().catch(() => null)), id), "cadastro");
}
