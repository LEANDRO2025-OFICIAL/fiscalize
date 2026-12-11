import { buscarAlertas } from "@/lib/alertas";
import { SinoAlertas } from "@/components/sino-alertas";

// Server component do topo: calcula na hora (cache por requisição) e passa só o necessário ao cliente.
export async function SinoServidor({ organizacaoId, incluirPagamentos }: { organizacaoId: string; incluirPagamentos: boolean }) {
  let alertas: Awaited<ReturnType<typeof buscarAlertas>> = [];
  try {
    alertas = await buscarAlertas(organizacaoId, undefined, incluirPagamentos);
  } catch {
    // O sino nunca derruba a página.
  }
  const criticos = alertas.filter((a) => a.nivel === "critico").length;
  return <SinoAlertas criticos={criticos} total={alertas.length} itens={alertas.slice(0, 10).map(({ nivel, titulo, href }) => ({ nivel, titulo, href }))} />;
}
