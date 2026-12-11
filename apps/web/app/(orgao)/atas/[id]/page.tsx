import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { contrato } from "@contratacao/db/schema";
import { hojeISO } from "@contratacao/domain";
import { linkControle } from "@/components/campos-controle";
import { AlterarVigenciaAta, ConsumoAta, GerarContratoAta, ItensAta } from "@/components/formularios-ata";
import { BarraConsumoAta, celulaAta, moedaAta, quantidadeExibida, VigenciaAta } from "@/components/painel-atas";
import { Cabecalho, Cartao, Tabela, Vazio } from "@/components/ui";
import { buscarAta, detalharAta, podeCadastrarAta, podeConsumirAta, referenciasAta } from "@/lib/atas";
import { formatarCnpj, formatarData, formatarDataHora } from "@/lib/formatar";
import { getSessao } from "@/lib/sessao";

export default async function PaginaAta({ params }: { params: Promise<{ id: string }> }) {
  const sessao = await getSessao();
  if (sessao.papel === "fornecedor") notFound();
  const { id } = await params;
  const hoje = hojeISO();
  const podeCadastrar = podeCadastrarAta(sessao.papel);
  const resultado = await comOrganizacao(sessao.organizacaoId, async (db) => {
    const registro = await buscarAta(db, sessao.organizacaoId, id);
    if (!registro) return null;
    const ata = await detalharAta(db, registro, hoje);
    const itensDisponiveis = ata.itens.filter((item) => item.situacaoSaldo !== "esgotado");
    const podeConsumir = podeConsumirAta(sessao.papel) && ata.situacao === "ativa" && ata.dataAssinatura <= hoje && itensDisponiveis.length > 0;
    const contratos = podeConsumir ? await db.select({ id: contrato.id, numero: contrato.numero }).from(contrato)
      .where(eq(contrato.organizacaoId, sessao.organizacaoId)).orderBy(contrato.numero) : [];
    return { ata, podeConsumir, itensDisponiveis, contratos };
  });
  if (!resultado) notFound();
  const { ata, podeConsumir, itensDisponiveis, contratos } = resultado;
  const proximo = (ata.itens.at(-1)?.numeroItem ?? 0) + 1;
  return (
    <>
      <Link href="/atas" className={`${linkControle} mb-3 inline-block text-sm`}>Voltar para atas</Link>
      <Cabecalho titulo={`Ata ${ata.numero}/${ata.ano}`} descricao={ata.objeto} acao={<VigenciaAta estado={ata.estado} />} />
      <div className="space-y-5">
        <Cartao titulo="Dados da ata">
          <dl className="grid gap-4 p-5 text-sm sm:grid-cols-3">
            <div><dt className="text-texto-suave">Fornecedor</dt><dd>{ata.fornecedorNome} · {formatarCnpj(ata.fornecedorCnpj)}</dd></div>
            <div><dt className="text-texto-suave">Assinatura</dt><dd>{formatarData(ata.dataAssinatura)}</dd></div>
            <div><dt className="text-texto-suave">Fim da vigência</dt><dd>{formatarData(ata.vigencia.fim)}{ata.prorrogadaAte && ` (prorrogada de ${formatarData(ata.vigenciaFim)})`}</dd></div>
            <div><dt className="text-texto-suave">Valor registrado</dt><dd>{moedaAta(ata.valorRegistradoCentavos)}</dd></div>
            <div><dt className="text-texto-suave">Valor utilizado</dt><dd>{moedaAta(ata.valorConsumidoCentavos)}</dd></div>
            <div><dt className="text-texto-suave">Saldo em valor</dt><dd>{moedaAta(ata.valorSaldoCentavos)}</dd></div>
          </dl>
        </Cartao>
        {podeCadastrar && ata.situacao === "ativa" && <AlterarVigenciaAta id={id} fim={ata.vigencia.fim} />}
        {ata.eventos.length > 0 && <Cartao titulo="Histórico de vigência">
          <Tabela colunas={["Registro", "Operação", "Novo fim", "Motivo"].map((rotulo) => ({ rotulo }))}>
            {ata.eventos.map((evento) => <tr key={evento.id}>
              <td className={celulaAta}>{formatarDataHora(evento.criadoEm)}</td>
              <td className={celulaAta}>{evento.tipo === "prorrogacao" ? "Prorrogação" : "Cancelamento"}</td>
              <td className={celulaAta}>{evento.prorrogadaAte ? formatarData(evento.prorrogadaAte) : ""}</td>
              <td className={celulaAta}>{evento.motivo}</td>
            </tr>)}
          </Tabela>
        </Cartao>}
        <Cartao titulo="Itens e saldo" id="itens">
          {ata.itens.length === 0 ? <Vazio titulo="Nenhum item cadastrado" texto="Os itens cadastrados e seus saldos aparecem aqui." /> :
            <Tabela colunas={["Item", "Registrado", "Consumido", "Saldo", "Valor unitário", "Saldo em valor", "Consumo"].map((rotulo) => ({ rotulo }))}>
              {ata.itens.map((i) => <tr key={i.id} id={`item-${i.id}`}>
                <td className={celulaAta}>{i.numeroItem}. {i.descricao}</td>
                <td className={celulaAta}>{quantidadeExibida(i.quantidadeRegistrada)} {i.unidade}</td>
                <td className={celulaAta}>{quantidadeExibida(i.quantidadeConsumida)} {i.unidade}</td>
                <td className={celulaAta}>{quantidadeExibida(i.quantidadeSaldo)} {i.unidade}</td>
                <td className={celulaAta}>{moedaAta(i.valorUnitarioCentavos)}</td>
                <td className={celulaAta}>{moedaAta(i.valorSaldoCentavos)}</td>
                <td className={celulaAta}><BarraConsumoAta percentual={i.consumoPercentual} saldo={i.situacaoSaldo} /></td>
              </tr>)}
            </Tabela>}
        </Cartao>
        {podeCadastrar && ata.situacao === "ativa" && <ItensAta id={id} proximo={proximo} />}
        {podeConsumir && <ConsumoAta id={id} itens={itensDisponiveis} contratos={contratos} hoje={hoje} inicio={ata.dataAssinatura} fim={hoje < ata.vigencia.fim ? hoje : ata.vigencia.fim} />}
        {podeCadastrar && podeConsumir && ata.estado !== "vencida" && <GerarContratoAta id={id} itens={itensDisponiveis} hoje={hoje} inicio={ata.dataAssinatura} />}
        <Cartao titulo="Histórico de consumos" id="consumos">
          {ata.consumos.length === 0 ? <Vazio titulo="Nenhum consumo registrado" texto="O histórico registra a data, a quantidade e o documento de cada consumo." /> :
            <Tabela colunas={["Data", "Item", "Quantidade", "Documento", "Contrato"].map((rotulo) => ({ rotulo }))}>
              {ata.consumos.map((c) => <tr key={c.id}>
                <td className={celulaAta}>{formatarData(c.data)}</td>
                <td className={celulaAta}>{c.numeroItem}</td>
                <td className={celulaAta}>{quantidadeExibida(c.quantidade)}</td>
                <td className={celulaAta}>{c.documento}</td>
                <td className={celulaAta}>{c.contratoId && c.numeroContrato ? <Link className={linkControle} href={`/contratos/${c.contratoId}`}>{c.numeroContrato}</Link> : "Sem vínculo"}</td>
              </tr>)}
            </Tabela>}
        </Cartao>
        <p className="text-xs text-texto-suave">{referenciasAta}</p>
      </div>
    </>
  );
}
