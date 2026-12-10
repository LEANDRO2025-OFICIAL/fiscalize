import Link from "next/link";
import type { PainelCiclo } from "@/lib/painel-ciclo";

type Tom = "neutro" | "alerta" | "erro";
const destaque: Record<Tom, string> = { neutro: "text-texto-suave", alerta: "font-semibold text-alerta", erro: "font-semibold text-erro" };

/**
 * Faixa "Ciclo da contratação" do Início: cinco cartões clicáveis, um por módulo, com números do órgão.
 * Server Component, sem estado. Mesmo estilo da faixa de ciclo das páginas de processo, licitação e contrato.
 */
export function PainelCicloContratacao({ painel }: { painel: PainelCiclo | null }) {
  if (!painel) return null;
  const { planejamento: pl, preparatoria: pr, licitacoes: li, contratos: co, controle: ct } = painel;
  const cartoes: { chave: string; rotulo: string; href: string; numero: number; unidade: string; linhas: { texto: string; tom: Tom }[] }[] = [
    { chave: "planejamento", rotulo: "Planejamento", href: "/planejamento", numero: pl.itens, unidade: pl.itens === 1 ? "item no PCA" : "itens no PCA", linhas: [
      { texto: pl.exercicio ? `Exercício ${pl.exercicio}` : "Nenhum exercício cadastrado", tom: "neutro" },
      { texto: `${pl.riscoAlto} de risco alto`, tom: pl.riscoAlto > 0 ? "erro" : "neutro" }] },
    { chave: "fase-preparatoria", rotulo: "Fase preparatória", href: "/fase-preparatoria", numero: pr.total, unidade: pr.total === 1 ? "processo" : "processos", linhas: [
      { texto: `${pr.emElaboracao} em elaboração · ${pr.concluidos} concluído(s)`, tom: "neutro" },
      { texto: `${pr.pendentesEtpTr} com ETP/TR pendente`, tom: pr.pendentesEtpTr > 0 ? "alerta" : "neutro" }] },
    { chave: "licitacoes", rotulo: "Licitações", href: "/licitacoes", numero: li.emAndamento, unidade: "em andamento", linhas: [
      { texto: `${li.homologadas} homologada(s)`, tom: "neutro" }] },
    { chave: "contratos", rotulo: "Contratos", href: "/contratos", numero: co.vigentes, unidade: co.vigentes === 1 ? "vigente" : "vigentes", linhas: [
      { texto: `${co.vencemEm30Dias} vencem em 30 dias`, tom: co.vencemEm30Dias > 0 ? "alerta" : "neutro" }] },
    { chave: "controle", rotulo: "Controle", href: "/determinacoes", numero: ct.abertas, unidade: ct.abertas === 1 ? "determinação aberta" : "determinações abertas", linhas: [
      { texto: `${ct.vencidas} vencida(s)`, tom: ct.vencidas > 0 ? "erro" : "neutro" }] },
  ];
  return (
    <nav aria-label="Ciclo da contratação" className="mb-6 rounded-card border border-borda bg-superficie shadow-card">
      <h2 className="border-b border-borda px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-texto-suave">Ciclo da contratação</h2>
      <ol className="grid divide-y divide-borda sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x">
        {cartoes.map((c, i) => (
          <li key={c.chave}>
            <Link href={c.href} className="block h-full px-4 py-3 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primario">
              <p className="text-xs font-semibold text-texto-suave">{i + 1}. {c.rotulo}</p>
              <p className="mt-1 flex items-baseline gap-1.5"><span className="tabular text-[1.625rem] font-semibold leading-tight text-texto">{c.numero}</span><span className="text-xs text-texto-suave">{c.unidade}</span></p>
              {c.linhas.map((l) => <p key={l.texto} className={`mt-0.5 text-xs ${destaque[l.tom]}`}>{l.texto}</p>)}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
