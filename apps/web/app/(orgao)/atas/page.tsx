import Link from "next/link";
import { notFound } from "next/navigation";
import { comOrganizacao } from "@contratacao/db/client";
import { hojeISO } from "@contratacao/domain";
import { CampoControle, campoControle, linkControle } from "@/components/campos-controle";
import { NovaAta } from "@/components/formularios-ata";
import { BarraConsumoAta, celulaAta, moedaAta, VigenciaAta } from "@/components/painel-atas";
import { Cabecalho, Cartao, Indicador, Tabela, Vazio } from "@/components/ui";
import { filtrarAtas, listarAtas, podeCadastrarAta, referenciasAta, rotuloVigenciaAta } from "@/lib/atas";
import { formatarData } from "@/lib/formatar";
import { getSessao } from "@/lib/sessao";

export default async function PaginaAtas({ searchParams }: { searchParams: Promise<{ situacao?: string; q?: string }> }) {
  const sessao = await getSessao();
  if (sessao.papel === "fornecedor") notFound();
  const { q, situacao } = await searchParams;
  const hoje = hojeISO();
  const todas = await comOrganizacao(sessao.organizacaoId, (db) => listarAtas(db, sessao.organizacaoId, hoje));
  const filtradas = filtrarAtas(todas, q, situacao);
  const resumo = todas.reduce((r, a) => {
    r[a.estado]++;
    r.registrado += BigInt(a.valorRegistradoCentavos);
    r.consumido += BigInt(a.valorConsumidoCentavos);
    return r;
  }, { vigente: 0, a_vencer: 0, vencida: 0, cancelada: 0, registrado: 0n, consumido: 0n });
  const filtros = new URLSearchParams();
  if (typeof q === "string" && q) filtros.set("q", q.slice(0, 120));
  if (typeof situacao === "string" && Object.hasOwn(rotuloVigenciaAta, situacao)) filtros.set("situacao", situacao);
  return (
    <>
      <Cabecalho titulo="Atas de registro de preços" descricao="Acompanhe a vigência, os consumos e os saldos das atas."
        acao={<a href={`/api/exportar/atas?${filtros}`} download className={linkControle}>Exportar CSV</a>} />
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Indicador rotulo="Atas vigentes" valor={String(resumo.vigente + resumo.a_vencer)} tom="sucesso" />
        <Indicador rotulo="A vencer em 90 dias" valor={String(resumo.a_vencer)} tom="alerta" />
        <Indicador rotulo="Vencidas" valor={String(resumo.vencida)} tom="erro" />
        <Indicador rotulo="Valor registrado" valor={moedaAta(resumo.registrado.toString())} />
        <Indicador rotulo="Valor utilizado" valor={moedaAta(resumo.consumido.toString())} tom="primario" />
      </div>
      <div className="mt-6 space-y-5">
        {podeCadastrarAta(sessao.papel) && <NovaAta hoje={hoje} />}
        <form action="/atas" className="flex flex-wrap items-end gap-3">
          <CampoControle rotulo="Buscar atas"><input className={campoControle} type="search" name="q" maxLength={120} defaultValue={typeof q === "string" ? q : ""} placeholder="Número, objeto ou fornecedor" /></CampoControle>
          <CampoControle rotulo="Situação"><select className={campoControle} name="situacao" defaultValue={filtros.get("situacao") ?? ""}>
            <option value="">Todas</option>
            {Object.entries(rotuloVigenciaAta).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
          </select></CampoControle>
          <button type="submit" className="rounded-lg bg-primario px-4 py-2 text-sm font-semibold text-white">Filtrar</button>
        </form>
        <Cartao titulo={`Atas (${filtradas.length})`}>
          {!filtradas.length ? <Vazio titulo="Nenhuma ata encontrada" texto="As atas cadastradas que correspondem aos filtros aparecem aqui." /> :
            <Tabela colunas={["Ata", "Fornecedor", "Fim da vigência", "Situação", "Valor registrado", "Utilizado", "Consumo"].map((rotulo) => ({ rotulo }))}>
              {filtradas.map((a) => <tr key={a.id}>
                <td className={celulaAta}><Link className={linkControle} href={`/atas/${a.id}`}>{a.numero}/{a.ano}</Link><p className="mt-1 text-xs text-texto-suave">{a.objeto}</p></td>
                <td className={celulaAta}>{a.fornecedorNome}</td>
                <td className={celulaAta}>{formatarData(a.vigencia.fim)}</td>
                <td className={celulaAta}><VigenciaAta estado={a.estado} /></td>
                <td className={celulaAta}>{moedaAta(a.valorRegistradoCentavos)}</td>
                <td className={celulaAta}>{moedaAta(a.valorConsumidoCentavos)}</td>
                <td className={celulaAta}><BarraConsumoAta percentual={a.consumoPercentual} saldo={a.situacaoSaldo} /></td>
              </tr>)}
            </Tabela>}
        </Cartao>
        <p className="text-xs text-texto-suave">{referenciasAta}</p>
      </div>
    </>
  );
}
