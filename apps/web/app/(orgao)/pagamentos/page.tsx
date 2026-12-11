import Link from "next/link";
import { notFound } from "next/navigation";
import { comOrganizacao } from "@contratacao/db/client";
import { pagamentos } from "@contratacao/domain";
import { CampoControle, campoControle, linkControle } from "@/components/campos-controle";
import { FormularioRegistro } from "@/components/formulario-registro";
import { Cabecalho, Cartao, Selo, Tabela, Vazio } from "@/components/ui";
import { formatarMoeda } from "@/lib/formatar";
import { carregarFilaPagamentos, fonteNaoInformada, medicoesParaAteste, momentoPagamento, podeGerirPagamentos } from "@/lib/pagamentos";
import { getSessao } from "@/lib/sessao";

const endpoint = "/api/pagamentos";
const celula = "px-4 py-3 align-top";

export default async function PaginaPagamentos() {
  const sessao = await getSessao();
  if (!podeGerirPagamentos(sessao.papel)) notFound();

  const [fila, medicoes] = await comOrganizacao(sessao.organizacaoId, (db) => Promise.all([
    carregarFilaPagamentos(db, sessao.organizacaoId),
    medicoesParaAteste(db, sessao.organizacaoId),
  ]));

  return (
    <>
      <Cabecalho titulo="Ordem cronológica de pagamentos"
        descricao="A fila começa no registro do ateste da nota fiscal de uma medição aprovada."
        acao={<Link className={linkControle} href="/api/exportar/pagamentos">Exportar CSV</Link>} />
      <div className="space-y-5">
        {fila.length === 0 && <Cartao><Vazio titulo="Fila vazia" texto="Ateste uma nota fiscal para incluir a medição na fila." /></Cartao>}
        {fila.map(({ fonteRecurso, categoria, itens }) => (
          <Cartao key={JSON.stringify([fonteRecurso, categoria])} titulo={`${fonteRecurso ?? fonteNaoInformada} · ${pagamentos.categorias[categoria]}`}>
            <Tabela colunas={["Posição", "Credor e medição", "Nota fiscal", "Exigível desde", "Valor líquido", "Pagamento"].map((rotulo) => ({ rotulo }))}>
              {itens.map((item) => (
                <tr key={item.id} id={`pagamento-${item.id}`} className={item.posicao === 1 ? "bg-primario-suave/40" : undefined}>
                  <td className={celula}>{item.posicao === 1 ? <Selo tom="primario">1º da fila</Selo> : item.posicao ? `${item.posicao}º` : ""}</td>
                  <td className={celula}>
                    <div className="font-semibold">{item.fornecedor}</div>
                    <Link className={linkControle} href={`/medicoes/${item.medicaoId}`}>{item.numeroContrato}, medição {item.numeroMedicao}</Link>
                  </td>
                  <td className={celula}>{item.notaFiscal}</td>
                  <td className={celula}>
                    {momentoPagamento(item.exigivelEm)}
                    {item.emAlerta && <div className="mt-1"><Selo tom="erro">Mais de 30 dias sem pagamento</Selo></div>}
                  </td>
                  <td className={`${celula} tabular whitespace-nowrap`}>{formatarMoeda(item.valorLiquido)}</td>
                  <td className={celula}>
                    {item.pagoEm ? <>
                      <p>Pago em {momentoPagamento(item.pagoEm)}</p>
                      {item.quebraOrdem && <><Selo tom="alerta">Fora da ordem</Selo><p className="mt-1 text-texto-suave">{item.justificativaQuebra}</p></>}
                    </> : (
                      <details>
                        <summary className="cursor-pointer font-semibold">Registrar pagamento</summary>
                        <div className="mt-2 min-w-48">
                          <FormularioRegistro endpoint={endpoint} rotulo="Confirmar pagamento">
                            <input type="hidden" name="acao" value="pagar" />
                            <input type="hidden" name="id" value={item.id} />
                            {item.posicao !== null && item.posicao > 1 && <CampoControle rotulo="Justificativa da quebra de ordem (mínimo de 30 caracteres)">
                              <textarea className={campoControle} name="justificativaQuebra" required minLength={pagamentos.MINIMO_JUSTIFICATIVA} maxLength={2000} />
                            </CampoControle>}
                          </FormularioRegistro>
                        </div>
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </Tabela>
          </Cartao>
        ))}
        <Cartao titulo="Medições aprovadas aguardando ateste">
          {medicoes.length === 0 ? <Vazio titulo="Nenhuma medição para atestar" texto="As medições aprovadas aparecem aqui até que a nota fiscal seja atestada." /> :
            <div className="divide-y divide-borda">
              {medicoes.map((m) => (
                <details key={m.medicaoId} className="px-5 py-4">
                  <summary className="cursor-pointer text-sm font-semibold">{m.numeroContrato}, medição {m.numeroMedicao} · {m.fornecedor}</summary>
                  <div className="mt-3 max-w-lg">
                    <p className="mb-3 text-sm text-texto-suave">Fonte do contrato: {m.fonteRecurso ?? fonteNaoInformada}</p>
                    <FormularioRegistro endpoint={endpoint} rotulo="Registrar ateste">
                      <input type="hidden" name="acao" value="atestar" />
                      <input type="hidden" name="medicaoId" value={m.medicaoId} />
                      <CampoControle rotulo="Número da nota fiscal"><input className={campoControle} name="notaFiscal" required maxLength={120} /></CampoControle>
                      {m.fonteRecurso === null && <CampoControle rotulo="Definir fonte de recurso do contrato (opcional)">
                        <input className={campoControle} name="fonteRecurso" maxLength={120} />
                      </CampoControle>}
                      <CampoControle rotulo="Categoria de pagamento">
                        <select name="categoria" className={campoControle} defaultValue={pagamentos.categoriaDoContrato(m.categoriaContrato)}>
                          {Object.entries(pagamentos.categorias).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
                        </select>
                      </CampoControle>
                    </FormularioRegistro>
                  </div>
                </details>
              ))}
            </div>}
        </Cartao>
      </div>
    </>
  );
}
