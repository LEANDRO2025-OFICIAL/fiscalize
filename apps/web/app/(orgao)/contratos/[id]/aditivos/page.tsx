import Link from "next/link";
import { comOrganizacao } from "@contratacao/db/client";
import { contrato } from "@contratacao/db/schema";
import { eq, and } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getSessao } from "@/lib/sessao";
import { formatarData, formatarMoeda } from "@/lib/formatar";
import { Cabecalho, Cartao, Selo, Tabela, Vazio } from "@/components/ui";
import { NovoAditivo } from "@/components/novo-aditivo";
import { listarAditivos, PODE_GERIR_ADITIVOS } from "@/lib/aditivos";
import { fiscalPodeOperar } from "@/lib/designacao";
import { aditivos as dominioAditivos, prorrogacao as dominioProrrogacao } from "@contratacao/domain/src";

const selTom = { ok: "sucesso", atencao: "alerta", excedido: "erro" } as const;
const selTxt = { ok: "Dentro do limite", atencao: "Atenção: perto do limite", excedido: "Limite excedido" } as const;

function BarraLimite({ rotulo, valor, perc, limite, situacao, saldo }: { rotulo: string; valor: number; perc: number; limite: number; situacao: "ok" | "atencao" | "excedido"; saldo: number }) {
  const cor = situacao === "excedido" ? "bg-erro" : situacao === "atencao" ? "bg-alerta" : "bg-sucesso";
  const larg = Math.min(100, (perc / limite) * 100);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <strong>{rotulo}</strong>
        <Selo tom={selTom[situacao]}>{selTxt[situacao]}</Selo>
      </div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={Math.min(perc, limite)} aria-valuemin={0} aria-valuemax={limite} aria-label={`${rotulo}: ${perc.toLocaleString("pt-BR")}% de ${limite}%`}>
        <div className={`h-full rounded-full ${cor}`} style={{ width: `${larg}%` }} />
      </div>
      <p className="mt-2 text-sm tabular">{formatarMoeda(valor)} ({perc.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}% de {limite}%)</p>
      <p className="text-xs text-texto-suave tabular">{saldo >= 0 ? `Saldo disponível: ${formatarMoeda(saldo)}` : `Excedente: ${formatarMoeda(-saldo)}`}</p>
    </div>
  );
}

export default async function PaginaAditivos({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ reforma?: string }> }) {
  const { id: contratoId } = await params;
  const simulaReforma = (await searchParams).reforma === "1";
  const sessao = await getSessao();


  const { aditivos, contratoBasico, podeGerir } = await comOrganizacao(sessao.organizacaoId, async (db) => {
    const [contratoData] = await db.select({
      numero: contrato.numero,
      objeto: contrato.objeto,
      valorGlobal: contrato.valorGlobal,
      dataAssinatura: contrato.dataAssinatura,
      reforma: contrato.reformaEdificioEquipamento,
      continuo: contrato.continuo,
      categoria: contrato.categoria,
    }).from(contrato).where(and(
      eq(contrato.id, contratoId),
      eq(contrato.organizacaoId, sessao.organizacaoId)
    ));

    const podeGerir = !!contratoData && PODE_GERIR_ADITIVOS.includes(sessao.papel)
      && (sessao.papel !== "fiscal" || await fiscalPodeOperar(db, sessao.organizacaoId, sessao.usuarioId, contratoId, true));
    const aditivos = contratoData ? await listarAditivos(db, sessao.organizacaoId, contratoId) : [];

    return { aditivos, contratoBasico: contratoData, podeGerir };
  });

  if (!contratoBasico) notFound();
  const reformaCadastro = contratoBasico.reforma;
  const reforma = dominioAditivos.reformaEfetiva(reformaCadastro, simulaReforma);
  const lim = dominioAditivos.calcularLimiteAlteracoes({ valorInicial: contratoBasico.valorGlobal, aditivos, reforma });
  const fimMaximo = dominioProrrogacao.avaliarProrrogacao({ dataInicio: contratoBasico.dataAssinatura, dataFimAtual: contratoBasico.dataAssinatura, continuo: true, hoje: contratoBasico.dataAssinatura }).novaDataFimMaxima;
  const continuo = dominioProrrogacao.resolverContinuo(contratoBasico.continuo, contratoBasico.categoria).continuo;

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href={`/contratos/${contratoId}`} className="text-texto-suave hover:text-primario">← Contrato {contratoBasico.numero}</Link>
      </p>
      <Cabecalho
        titulo={`Aditivos do Contrato ${contratoBasico.numero}`}
        descricao={`Gerenciamento de aditivos para o contrato: ${contratoBasico.objeto}`}
      />

      <section className="mt-8">
        <Cartao titulo="Limite de alterações (art. 125 da Lei 14.133/2021)" acao={
          reformaCadastro
            ? <span className="text-sm font-medium text-texto-suave">Reforma de edifício ou de equipamento: sim (cadastro do contrato)</span>
            : (
              <Link href={simulaReforma ? `/contratos/${contratoId}/aditivos` : `/contratos/${contratoId}/aditivos?reforma=1`} className="text-sm font-medium text-primario hover:underline" aria-pressed={simulaReforma}>
                {simulaReforma ? "Simulação de reforma de edifício ou de equipamento: ligada (desativar)" : "Reforma de edifício ou de equipamento: não (simular)"}
              </Link>
            )
        }>
          <div className="grid gap-6 px-5 py-4 sm:grid-cols-2">
            <BarraLimite rotulo="Acréscimos" valor={lim.acrescimos} perc={lim.percAcrescimo} limite={lim.limiteAcrescimo} situacao={lim.situacaoAcrescimo} saldo={lim.saldoAcrescimo} />
            <BarraLimite rotulo="Supressões" valor={lim.supressoes} perc={lim.percSupressao} limite={lim.limiteSupressao} situacao={lim.situacaoSupressao} saldo={lim.saldoSupressao} />
          </div>
          <p className="px-5 pb-4 text-xs text-texto-suave">Base de referência: valor inicial do contrato ({formatarMoeda(contratoBasico.valorGlobal)}). Confira se houve reajuste antes de decidir. A projeção inclui os termos propostos e soma acréscimos e supressões separadamente.</p>
        </Cartao>
      </section>

      <section className="mt-8">
        <Cartao titulo="Lista de Aditivos">
          {aditivos.length === 0 ? (
            <Vazio titulo="Nenhum aditivo cadastrado" texto="Este contrato ainda não possui aditivos registrados." />
          ) : (
            <Tabela colunas={[
              { rotulo: "Número" },
              { rotulo: "Tipo" },
              { rotulo: "Objeto" },
              { rotulo: "Valor" },
              { rotulo: "Assinatura" },
              { rotulo: "Vigência" },
              { rotulo: "Situação" },
              ...(podeGerir ? [{ rotulo: "Minuta" }] : []),
            ]}>
              {aditivos.map((a) => (
                <tr id={`aditivo-${a.id}`} key={a.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3.5 font-medium">{a.propostaId && <span id={`aditivo-${a.propostaId}`} />}{a.numero}</td>
                  <td className="px-5 py-3.5">{dominioAditivos.ROTULOS_TIPO_ADITIVO[a.tipo] ?? a.tipo}</td>
                  <td className="px-5 py-3.5 max-w-md truncate">{a.objeto}</td>
                  <td className="px-5 py-3.5 tabular-nums">{a.acrescimoCentavos === null ? formatarMoeda(a.valor) : (
                    <>Acréscimo: {formatarMoeda(a.acrescimoCentavos / 100)}<br />Supressão: {formatarMoeda((a.supressaoCentavos ?? 0) / 100)}</>
                  )}</td>
                  <td className="px-5 py-3.5 tabular-nums">{a.dataAssinatura ? formatarData(a.dataAssinatura) : "Pendente"}</td>
                  <td className="px-5 py-3.5">
                    {a.vigenciaInicio && a.vigenciaFim && <>{formatarData(a.vigenciaInicio)} a </>}
                    {a.vigenciaFim ? formatarData(a.vigenciaFim) : "Sem alteração"}
                  </td>
                  <td className="px-5 py-3.5">
                    <Selo tom={a.situacao === "formalizado" || a.dataPublicacao ? "sucesso" : "alerta"}>
                      {a.situacao === "formalizado" ? "Formalizado" : a.dataPublicacao ? "Publicado" : "Proposto"}
                    </Selo>
                  </td>
                  {podeGerir && <td className="space-x-3 px-5 py-3.5">
                    <a className="text-primario hover:underline" href={`/api/contratos/${contratoId}/aditivos/${a.id}/minuta?formato=docx`}>Word</a>
                    <a className="text-primario hover:underline" href={`/api/contratos/${contratoId}/aditivos/${a.id}/minuta?formato=md`}>Markdown</a>
                    {a.situacao === "proposto" && (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-primario">Formalizar aditivo</summary>
                        <NovoAditivo contratoId={contratoId} proposta={a} />
                      </details>
                    )}
                  </td>}
                </tr>
              ))}
            </Tabela>
          )}
        </Cartao>
      </section>

      {podeGerir && (
        <section className="mt-6" id="novo-aditivo">
          <Cartao titulo="Registrar novo aditivo">
            <NovoAditivo contratoId={contratoId} limiteDecenalFim={continuo ? fimMaximo : undefined} />
          </Cartao>
        </section>
      )}
    </>
  );
}
