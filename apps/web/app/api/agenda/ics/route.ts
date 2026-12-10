import { NextResponse } from "next/server";
import { agenda } from "@contratacao/domain";
import { buscarPrazosAgenda } from "@/lib/agenda";
import { getSessao } from "@/lib/sessao";

export async function GET() {
  const sessao = await getSessao();
  if (sessao.papel === "fornecedor") return NextResponse.json({ erro: "Sem permissão." }, { status: 403 });
  const prazos = await buscarPrazosAgenda(sessao.organizacaoId);
  const ics = agenda.gerarIcs(agenda.consolidarPrazos(prazos, new Date().toISOString().slice(0, 10)), new Date());
  return new NextResponse(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="agenda-ciclogov.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
