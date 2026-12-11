import Link from "next/link";
import { notFound } from "next/navigation";
import { agenda, hojeISO } from "@contratacao/domain";
import { Cabecalho, Cartao, Selo, Tabela, Vazio } from "@/components/ui";
import { buscarPrazosAgenda } from "@/lib/agenda";
import { formatarData } from "@/lib/formatar";
import { getSessao } from "@/lib/sessao";

const situacoes = ["vencido", "hoje", "7dias", "30dias", "futuro", "marco"] as const;
const rotuloSituacao: Record<string, string> = { vencido: "Vencidos", hoje: "Hoje", "7dias": "Em 7 dias", "30dias": "Em 30 dias", futuro: "Depois de 30 dias", marco: "Marcos" };
const origens = ["contrato", "obrigacao", "determinacao", "pca", "ocorrencia", "penalidade", "garantia", "reajuste", "aditivo", "ata_vigencia", "ata_consumo"] as const;
const rotuloOrigem: Record<string, string> = { contrato: "Contrato", obrigacao: "Obrigação", determinacao: "Determinação", pca: "PCA", ocorrencia: "Ocorrência", penalidade: "Penalidade", garantia: "Garantia", reajuste: "Reajuste", aditivo: "Aditivo", ata_vigencia: "Vigência de ata", ata_consumo: "Consumo de ata" };

function seloSituacao(s: string, dias: number) {
  if (s === "marco") return <Selo tom="neutro">Marco</Selo>;
  if (s === "vencido") return <Selo tom="erro">{Math.abs(dias)} {Math.abs(dias) === 1 ? "dia" : "dias"} de atraso</Selo>;
  if (s === "hoje") return <Selo tom="alerta">Vence hoje</Selo>;
  if (s === "7dias") return <Selo tom="alerta">Em {dias} {dias === 1 ? "dia" : "dias"}</Selo>;
  if (s === "30dias") return <Selo tom="primario">Em {dias} dias</Selo>;
  return <Selo tom="neutro">Em {dias} dias</Selo>;
}

export default async function PaginaAgenda({ searchParams }: { searchParams: Promise<{ situacao?: string; origem?: string }> }) {
  const sessao = await getSessao();
  if (sessao.papel === "fornecedor") notFound();
  const { situacao, origem } = await searchParams;
  const filtroSituacao = (situacoes as readonly string[]).includes(situacao ?? "") ? situacao : undefined;
  const filtroOrigem = (origens as readonly string[]).includes(origem ?? "") ? origem : undefined;
  const hoje = hojeISO();
  const todos = agenda.consolidarPrazos(await buscarPrazosAgenda(sessao.organizacaoId), hoje);
  const lista = todos.filter((p) => (!filtroSituacao || p.situacao === filtroSituacao) && (!filtroOrigem || p.origem === filtroOrigem));

  const link = (s?: string, o?: string) => {
    const q = new URLSearchParams();
    if (s) q.set("situacao", s);
    if (o) q.set("origem", o);
    const t = q.toString();
    return t ? `/agenda?${t}` : "/agenda";
  };
  const chip = (ativo: boolean) =>
    `rounded-full px-3 py-1 text-sm font-medium ring-1 ring-inset transition-colors ${ativo ? "bg-primario text-white ring-primario" : "bg-white text-texto-suave ring-slate-200 hover:bg-slate-50"}`;

  return (
    <>
      <Cabecalho
        titulo="Agenda de prazos"
        descricao="Todos os prazos do órgão em um só lugar: vigência de contratos e atas, obrigações, determinações, plano de contratações, ocorrências e penalidades."
        acao={<div className="flex gap-2"><a href="/api/exportar/agenda" download className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-primario ring-1 ring-inset ring-slate-200 hover:bg-slate-50">Exportar CSV</a><a href="/api/agenda/ics" download className="rounded-lg bg-primario px-4 py-2 text-sm font-medium text-white hover:bg-primario-escuro">Baixar calendário (.ics)</a></div>}
      />

      <div className="mb-3 flex flex-wrap items-center gap-2" aria-label="Filtrar por situação">
        <span className="text-sm text-texto-suave">Situação:</span>
        <Link href={link(undefined, filtroOrigem)} className={chip(!filtroSituacao)}>Todas</Link>
        {situacoes.map((s) => (
          <Link key={s} href={link(s, filtroOrigem)} className={chip(filtroSituacao === s)}>{rotuloSituacao[s]}</Link>
        ))}
      </div>
      <div className="mb-6 flex flex-wrap items-center gap-2" aria-label="Filtrar por origem">
        <span className="text-sm text-texto-suave">Origem:</span>
        <Link href={link(filtroSituacao, undefined)} className={chip(!filtroOrigem)}>Todas</Link>
        {origens.map((o) => (
          <Link key={o} href={link(filtroSituacao, o)} className={chip(filtroOrigem === o)}>{rotuloOrigem[o]}</Link>
        ))}
      </div>

      <Cartao titulo={`Prazos (${lista.length})`}>
        {lista.length === 0 ? (
          <Vazio titulo="Nenhum prazo encontrado" texto="Não há prazos para os filtros escolhidos." />
        ) : (
          <Tabela colunas={[{ rotulo: "Data" }, { rotulo: "Origem" }, { rotulo: "Prazo" }, { rotulo: "Situação" }]}>
            {lista.map((p) => (
              <tr key={`${p.origem}-${p.id}`} className={p.situacao === "vencido" && p.origem !== "reajuste" ? "hover:bg-red-50/50" : "hover:bg-slate-50"}>
                <td className="tabular px-5 py-3.5 text-texto-suave">{formatarData(p.data)}</td>
                <td className="px-5 py-3.5"><Selo tom="neutro">{rotuloOrigem[p.origem]}</Selo></td>
                <td className="px-5 py-3.5 font-medium"><Link href={p.href} className="text-primario hover:underline">{p.titulo}</Link></td>
                <td className="px-5 py-3.5">{p.origem === "reajuste" ? <Selo tom="neutro">Anualidade completada</Selo> : seloSituacao(p.situacao, p.diasRestantes)}</td>
              </tr>
            ))}
          </Tabela>
        )}
      </Cartao>
    </>
  );
}
