import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessao } from "@/lib/sessao";
import { buscarTarefas, type Tarefa } from "@/lib/tarefas";
import { formatarData } from "@/lib/formatar";
import { Cabecalho, Cartao, Selo, Vazio } from "@/components/ui";

const tipoRotulo: Record<Tarefa["tipo"], string> = {
  medicao_decidir: "Medição", medicao_acompanhar: "Medição", recebimento: "Recebimento", obrigacao: "Obrigação",
  ocorrencia: "Ocorrência", apuracao_imr: "Apuração IMR", garantia: "Garantia", penalidade: "Penalidade",
};
const nivelRotulo: Record<Tarefa["nivel"], { titulo: string; tom: "erro" | "alerta" | "neutro" }> = {
  critico: { titulo: "Críticas", tom: "erro" },
  atencao: { titulo: "Atenção", tom: "alerta" },
  info: { titulo: "Informativas", tom: "neutro" },
};

function Grupo({ nivel, itens }: { nivel: Tarefa["nivel"]; itens: Tarefa[] }) {
  const { titulo, tom } = nivelRotulo[nivel];
  return (
    <Cartao titulo={`${titulo} (${itens.length})`} className="mt-6">
      {itens.length === 0 ? <Vazio titulo="Nada por aqui" texto="Nenhuma tarefa neste nível." /> : (
        <ul className="divide-y divide-borda">
          {itens.map((t, i) => (
            <li key={`${t.tipo}-${t.link}-${i}`}>
              <Link href={t.link} className="flex items-center justify-between gap-4 px-5 py-3 text-sm hover:bg-slate-50">
                <span className="flex items-center gap-3"><Selo tom={tom}>{tipoRotulo[t.tipo]}</Selo><span><span className="font-medium">Contrato {t.contratoNumero}</span>: {t.descricao}</span></span>
                <span className="tabular shrink-0 text-xs text-texto-suave">{formatarData(t.prazo)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Cartao>
  );
}

export default async function PaginaMinhasTarefas() {
  const sessao = await getSessao();
  if (sessao.papel === "fornecedor") redirect("/");
  const tarefas = await buscarTarefas(sessao.organizacaoId, sessao.usuarioId, sessao.papel);
  return (
    <>
      <Cabecalho titulo="Minhas tarefas" descricao="O que pede ação sua nos contratos que você acompanha, ordenado por prazo." />
      <Grupo nivel="critico" itens={tarefas.filter((t) => t.nivel === "critico")} />
      <Grupo nivel="atencao" itens={tarefas.filter((t) => t.nivel === "atencao")} />
      <Grupo nivel="info" itens={tarefas.filter((t) => t.nivel === "info")} />
    </>
  );
}
