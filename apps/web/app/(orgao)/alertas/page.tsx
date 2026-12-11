import Link from "next/link";
import { redirect } from "next/navigation";
import { podeGerirPagamentos } from "@/lib/pagamentos";
import { getSessao } from "@/lib/sessao";
import { buscarAlertas, type Alerta } from "@/lib/alertas";
import { formatarData } from "@/lib/formatar";
import { Cabecalho, Cartao, Selo, Vazio } from "@/components/ui";

const origemRotulo: Record<string, string> = {
  contrato: "Vigência", obrigacao: "Obrigação", determinacao: "Determinação", pca: "Plano de contratações",
  ocorrencia: "Ocorrência", penalidade: "Penalidade", medicao: "Medição", aditivo: "Aditivo", ata_vigencia: "Vigência de ata", ata_consumo: "Consumo de ata", prorrogacao: "Prorrogação", cronograma: "Cronograma", reajuste: "Reajuste", pagamento: "Pagamento",
};

function Grupo({ titulo, tom, itens }: { titulo: string; tom: "erro" | "alerta"; itens: Alerta[] }) {
  return (
    <Cartao titulo={`${titulo} (${itens.length})`} className="mt-6">
      {itens.length === 0 ? <Vazio titulo="Nada por aqui" texto="Nenhum alerta neste nível." /> : (
        <ul className="divide-y divide-borda">
          {itens.map((a, i) => (
            <li key={i}>
              <Link href={a.href} className="flex items-center justify-between gap-4 px-5 py-3 text-sm hover:bg-slate-50">
                <span className="flex items-center gap-3"><Selo tom={tom}>{origemRotulo[a.origem] ?? a.origem}</Selo>{a.titulo}</span>
                <span className="tabular shrink-0 text-xs text-texto-suave">{formatarData(a.data)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Cartao>
  );
}

export default async function PaginaAlertas() {
  const sessao = await getSessao();
  if (sessao.papel === "fornecedor") redirect("/");
  const alertas = await buscarAlertas(sessao.organizacaoId, undefined, podeGerirPagamentos(sessao.papel));
  return (
    <>
      <Cabecalho titulo="Alertas" descricao="Prazos, atas, medições, limites de aditivos e prorrogações que pedem ação, calculados agora." />
      <Grupo titulo="Críticos" tom="erro" itens={alertas.filter((a) => a.nivel === "critico")} />
      <Grupo titulo="Atenção" tom="alerta" itens={alertas.filter((a) => a.nivel === "atencao")} />
      {alertas.length >= 50 && <p className="mt-4 text-xs text-texto-suave">Exibindo os 50 mais urgentes.</p>}
    </>
  );
}
