import Link from "next/link";
import { comOrganizacao } from "@contratacao/db/client";
import { aditivo, contrato } from "@contratacao/db/schema";
import { eq, and } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getSessao } from "@/lib/sessao";
import { formatarData, formatarMoeda } from "@/lib/formatar";
import { Cabecalho, Cartao, Selo, Tabela, Vazio } from "@/components/ui";
import { NovoAditivo } from "@/components/novo-aditivo";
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
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={Math.round(perc * 100) / 100} aria-valuemin={0} aria-valuemax={limite} aria-label={`${rotulo}: ${perc.toLocaleString("pt-BR")}% de ${limite}%`}>
        <div className={`h-full rounded-full ${cor}`} style={{ width: `${larg}%` }} />
      </div>
      <p className="mt-2 text-sm tabular">{formatarMoeda(valor)} ({perc.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}% de {limite}%)</p>
      <p className="text-xs text-texto-suave tabular">{saldo >= 0 ? `Saldo disponível: ${formatarMoeda(saldo)}` : `Excedente: ${formatarMoeda(-saldo)}`}</p>
    </div>
  );
}

const tipoRotulo: Record<string, string> = {
  prorrogacao: "Prorrogação",
  acrescimo: "Acréscimo",
  reducao: "Redução",
  reforma: "Reforma",
  acerto: "Acerto",
  outro: "Outro"
};

const PODE_GERIR = ["administrador", "controlador", "fiscal"];

export default async function PaginaAditivos({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ reforma?: string }> }) {
  const { id: contratoId } = await params;
  const simulaReforma = (await searchParams).reforma === "1";
  const sessao = await getSessao();
  const podeGerir = PODE_GERIR.includes(sessao.papel);

  const { aditivos, contratoBasico } = await comOrganizacao(sessao.organizacaoId, async (db) => {
    const [contratoData] = await db.select({
      numero: contrato.numero,
      objeto: contrato.objeto,
      valorGlobal: contrato.valorGlobal,
      dataAssinatura: contrato.dataAssinatura,
      reforma: contrato.reformaEdificioEquipamento,
    }).from(contrato).where(and(
      eq(contrato.id, contratoId),
      eq(contrato.organizacaoId, sessao.organizacaoId)
    ));

    const aditivos = await db.select()
      .from(aditivo)
      .where(and(
        eq(aditivo.contratoId, contratoId),
        eq(aditivo.organizacaoId, sessao.organizacaoId)
      ))
      .orderBy(aditivo.numero);

    return { aditivos, contratoBasico: contratoData };
  });

  if (!contratoBasico) notFound();
  const reformaCadastro = contratoBasico.reforma;
  const reforma = dominioAditivos.reformaEfetiva(reformaCadastro, simulaReforma);
  const lim = dominioAditivos.calcularLimiteAlteracoes({ valorInicial: contratoBasico.valorGlobal, aditivos: aditivos.map((a) => ({ tipo: a.tipo, valor: a.valor })), reforma });
  const fimMaximo = dominioProrrogacao.avaliarProrrogacao({ dataInicio: contratoBasico.dataAssinatura, dataFimAtual: contratoBasico.dataAssinatura, continuo: true, hoje: contratoBasico.dataAssinatura }).novaDataFimMaxima;
  const proximoNumero = aditivos.reduce((m, a) => Math.max(m, a.numero), 0) + 1;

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
          <p className="px-5 pb-4 text-xs text-texto-suave">Base: valor inicial do contrato ({formatarMoeda(contratoBasico.valorGlobal)}). O artigo fala em valor inicial atualizado: se houve reajuste, confira a base antes de decidir. Acréscimos e supressões são somados separadamente, e aditivos só de prazo não contam.</p>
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
              { rotulo: "Status" }
            ]}>
              {aditivos.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3.5 font-medium">{a.numero}</td>
                  <td className="px-5 py-3.5">{tipoRotulo[a.tipo] ?? a.tipo}</td>
                  <td className="px-5 py-3.5 max-w-md truncate">{a.objeto}</td>
                  <td className="px-5 py-3.5 tabular-nums">{formatarMoeda(a.valor)}</td>
                  <td className="px-5 py-3.5 tabular-nums">{formatarData(a.dataAssinatura)}</td>
                  <td className="px-5 py-3.5">
                    {a.vigenciaInicio && a.vigenciaFim ? (
                      <>{formatarData(a.vigenciaInicio)} a {formatarData(a.vigenciaFim)}</>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <Selo tom={a.dataPublicacao ? "sucesso" : "alerta"}>
                      {a.dataPublicacao ? "Publicado" : "Em rascunho"}
                    </Selo>
                  </td>
                </tr>
              ))}
            </Tabela>
          )}
        </Cartao>
      </section>

      {podeGerir && (
        <section className="mt-6" id="novo-aditivo">
          <Cartao titulo="Registrar novo aditivo">
            <NovoAditivo contratoId={contratoId} proximoNumero={proximoNumero} reforma={reforma} limiteDecenalFim={fimMaximo} />
          </Cartao>
        </section>
      )}
    </>
  );
}
