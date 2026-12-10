import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessao } from "@/lib/sessao";
import { carregarLinhaTempo } from "@/lib/linha-tempo";
import { formatarData } from "@/lib/formatar";
import { Cabecalho, Cartao, Selo, Vazio } from "@/components/ui";
import type { linhaTempo } from "@contratacao/domain";

const tipos: Record<linhaTempo.TipoEventoLinha, { rotulo: string; icone: string; tom: "neutro" | "primario" | "sucesso" | "alerta" | "erro" }> = {
  assinatura: { rotulo: "Assinatura", icone: "✍", tom: "primario" },
  vigencia: { rotulo: "Vigência", icone: "⏱", tom: "neutro" },
  aditivo: { rotulo: "Aditivo", icone: "＋", tom: "primario" },
  medicao: { rotulo: "Medição", icone: "▤", tom: "sucesso" },
  recebimento: { rotulo: "Recebimento", icone: "✔", tom: "sucesso" },
  ocorrencia: { rotulo: "Ocorrência", icone: "!", tom: "alerta" },
  penalidade: { rotulo: "Penalidade", icone: "§", tom: "erro" },
  designacao: { rotulo: "Fiscal", icone: "☺", tom: "neutro" },
  auditoria: { rotulo: "Auditoria", icone: "#", tom: "neutro" },
};

export default async function PaginaLinhaDoTempo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sessao = await getSessao();
  const dados = await carregarLinhaTempo(sessao.organizacaoId, id, sessao.papel);
  if (!dados) notFound();
  const total = dados.grupos.reduce((s, g) => s + g.itens.length, 0);

  return (
    <>
      <p className="mb-2 text-sm"><Link href={`/contratos/${dados.contrato.id}`} className="text-texto-suave hover:text-primario">← Contrato {dados.contrato.numero}</Link></p>
      <Cabecalho titulo={`Linha do tempo do contrato ${dados.contrato.numero}`} descricao={dados.contrato.objeto} />
      {total === 0 ? (
        <Cartao><Vazio titulo="Sem eventos" texto="Os marcos e movimentos do contrato aparecerão aqui." /></Cartao>
      ) : (
        <div className="space-y-6">
          {dados.grupos.map((g) => (
            <section key={g.chave} aria-labelledby={`mes-${g.chave}`}>
              <h2 id={`mes-${g.chave}`} className="mb-2 text-sm font-semibold uppercase tracking-wide text-texto-suave">{g.rotulo}</h2>
              <ol className="space-y-2 border-l-2 border-borda pl-4">
                {g.itens.map((i, n) => {
                  const t = tipos[i.tipo];
                  return (
                    <li key={`${i.dia}-${n}`} className={`relative rounded-lg border px-4 py-3 text-sm ${i.marco ? "border-primario bg-primario-suave/40" : "border-borda bg-white"} ${i.previsto ? "border-dashed" : ""}`}>
                      <div className="flex flex-wrap items-center gap-2">
                        <span aria-hidden="true" className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs">{t.icone}</span>
                        <Selo tom={t.tom}>{t.rotulo}</Selo>
                        {i.previsto && <Selo tom="alerta">Previsto</Selo>}
                        <time dateTime={i.dia} className="tabular text-xs text-texto-suave">{formatarData(i.dia)}</time>
                      </div>
                      <p className="mt-1 font-medium">
                        {i.href ? <Link href={i.href} className="text-primario hover:underline">{i.titulo}</Link> : i.titulo}
                      </p>
                      {i.detalhe && <p className="text-xs text-texto-suave">{i.detalhe}</p>}
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
