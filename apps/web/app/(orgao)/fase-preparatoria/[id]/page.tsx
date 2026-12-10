import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { comOrganizacao } from "@contratacao/db/client";
import {
  cotacoesPreco, documentosPreparatorios, exercicios, itensPlano, licitacao, planosContratacao, processosPreparatorios,
} from "@contratacao/db/schema";
import { planejamento } from "@contratacao/domain";
import { CampoControle, campoControle, linkControle } from "@/components/campos-controle";
import { FormularioControle } from "@/components/formulario-controle";
import { CicloContratacao } from "@/components/ciclo-contratacao";
import { Cabecalho, Cartao, Indicador, Selo, Tabela, Vazio } from "@/components/ui";
import { carregarCiclo } from "@/lib/ciclo-carga";
import { formatarData, formatarDataHora, formatarMoeda } from "@/lib/formatar";
import { CAMPOS_ETP, CAMPOS_TR, MAX_ITENS_DFD, analiseDoProcesso, estadoDoProcesso, itensParaCotacao, trConcluidoParaEdital } from "@/lib/fase-preparatoria";
import { podeGerirControle, uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";
import { CamposDocumento, LinkBaixar, Pendencias, Secoes, SeloEtapa } from "../partes";

const ROTA = "/fase-preparatoria";
const rotuloPrioridade = { alta: "Alta", media: "Média", baixa: "Baixa" } as const;
const rotuloFonte = new Map(planejamento.FONTES_PRECO.map((f) => [f.tipo, f]));
const numero = (v: number | null) => (v === null ? "—" : formatarMoeda(v));

export default async function PaginaProcessoPreparatorio({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sessao = await getSessao();
  if (!uuidValido(id) || sessao.papel === "fornecedor") notFound();
  const orgaoId = sessao.organizacaoId;

  const { processo, origem, cotacoes, documentos, licitacoes, elos } = await comOrganizacao(orgaoId, async (tx) => {
    const [processo] = await tx.select().from(processosPreparatorios)
      .where(and(eq(processosPreparatorios.orgaoId, orgaoId), eq(processosPreparatorios.id, id)));
    if (!processo) notFound();
    const [origem] = await tx.select({ item: itensPlano, versao: planosContratacao.versao, exercicioId: exercicios.id, ano: exercicios.ano })
      .from(itensPlano)
      .innerJoin(planosContratacao, and(eq(planosContratacao.orgaoId, itensPlano.orgaoId), eq(planosContratacao.id, itensPlano.planoId)))
      .innerJoin(exercicios, and(eq(exercicios.orgaoId, planosContratacao.orgaoId), eq(exercicios.id, planosContratacao.exercicioId)))
      .where(and(eq(itensPlano.orgaoId, orgaoId), eq(itensPlano.id, processo.itemPlanoId)));
    if (!origem) notFound();
    const cotacoes = await tx.select().from(cotacoesPreco)
      .where(and(eq(cotacoesPreco.orgaoId, orgaoId), eq(cotacoesPreco.processoId, id)))
      .orderBy(asc(cotacoesPreco.criadoEm), asc(cotacoesPreco.id));
    const documentos = await tx.select().from(documentosPreparatorios)
      .where(and(eq(documentosPreparatorios.orgaoId, orgaoId), eq(documentosPreparatorios.processoId, id)));
    const licitacoes = await tx.select({ id: licitacao.id, numero: licitacao.numero, objeto: licitacao.objeto }).from(licitacao)
      .where(and(
        eq(licitacao.organizacaoId, orgaoId),
        processo.licitacaoId ? eq(licitacao.id, processo.licitacaoId) : undefined,
      )).orderBy(asc(licitacao.numero)).limit(200);
    const elos = await carregarCiclo(tx, orgaoId, sessao.papel, { processoId: id });
    return { processo, origem, cotacoes, documentos, licitacoes, elos };
  });

  const gestor = podeGerirControle(sessao.papel);
  // Processo vinculado a uma licitação fica congelado: só o vínculo pode ser desfeito.
  const travado = !!processo.licitacaoId;
  const contratoGerado = !!elos?.find((e) => e.chave === "contrato")?.existe;
  const pode = gestor && !travado;
  const campos = { processoId: id };
  const estado = estadoDoProcesso(processo, cotacoes.length, documentos);
  const andamento = planejamento.andamentoProcesso(estado);
  const etapa = (nome: planejamento.Etapa) => andamento.find((a) => a.etapa === nome)!;
  const analise = analiseDoProcesso(processo);
  const itensCotacao = itensParaCotacao(processo);
  const excluidas = analise?.itens.flatMap((i) => (i.analise?.excluidas ?? []).map((e) => ({ ...e, item: i.indice + 1 }))) ?? [];
  const etp = documentos.find((d) => d.tipo === "etp");
  const tr = documentos.find((d) => d.tipo === "tr");
  const vinculada = licitacoes.find((l) => l.id === processo.licitacaoId);
  const impedimentosVinculo = planejamento.impedimentosVinculo(estado);
  const { item } = origem;

  // Antes do primeiro salvamento, o formulário do DFD parte do que o item do PCA já informa.
  const dfd = processo.dfd ?? {
    unidadeRequisitante: item.unidadeResponsavel ?? "", responsavel: "", descricaoNecessidade: "", justificativa: "",
    itens: [{ descricao: item.objeto, quantidade: item.quantidade === null ? 0 : Number(item.quantidade), unidade: "" }],
    dataPrevista: item.prazo ?? "", prioridade: "media" as const,
  };
  const linhasItens = [...dfd.itens, ...Array.from({ length: 3 }, () => null)].slice(0, MAX_ITENS_DFD);

  const documentosDaFase = [
    { tipo: "etp" as const, salvo: etp, campos: CAMPOS_ETP, acao: "gerar_etp", impedimentos: planejamento.impedimentosEtp(estado),
      titulo: "3. Estudo técnico preliminar (ETP)",
      nota: "O art. 18, §2º exige ao menos os incisos I, IV, VI, VIII e XIII do §1º; cada um dos demais precisa de texto ou de justificativa de não contemplação, senão a minuta do ETP fica em elaboração. Necessidade, quantidades e valor vêm do DFD e da pesquisa de preços." },
    { tipo: "tr" as const, salvo: tr, campos: CAMPOS_TR, acao: "gerar_tr", impedimentos: planejamento.impedimentosTr(estado),
      titulo: "4. Termo de referência (TR)",
      nota: "As alíneas do art. 6º, XXIII são todas exigidas. Fundamentação, solução, requisitos e estimativa de valor partem do ETP." },
  ];

  return (
    <>
      <Link href={`/planejamento/${origem.exercicioId}#item-${item.id}`} className={`mb-3 inline-block text-sm ${linkControle}`}>
        Voltar ao item do PCA {origem.ano} (versão {origem.versao})
      </Link>
      <Cabecalho titulo={processo.objeto}
        descricao={`Fase preparatória · iniciada em ${formatarData(processo.criadoEm)}`}
        acao={vinculada
          ? <Link href={`/licitacoes/${vinculada.id}`} className={linkControle}>Licitação {vinculada.numero}</Link>
          : <Link href={ROTA} className={linkControle}>Todos os processos</Link>} />

      <CicloContratacao elos={elos} />

      <div className="space-y-5">
        <Cartao titulo="Andamento">
          <ol className="grid divide-y divide-borda sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            {andamento.map((a, i) => (
              <li key={a.etapa} className="px-5 py-4">
                <a href={`#${a.etapa}`} className="text-sm font-semibold text-texto hover:underline">{i + 1}. {planejamento.ROTULO_ETAPA[a.etapa]}</a>
                <p className="mt-2"><SeloEtapa situacao={a.situacao} /></p>
                <p className="mt-2 text-xs text-texto-suave">
                  {a.bloqueios.length ? `${a.bloqueios.length} pendência(s) bloqueante(s)` : a.avisos.length ? `${a.avisos.length} ponto(s) de atenção` : "Sem pendências"}
                </p>
              </li>
            ))}
          </ol>
        </Cartao>

        {travado && (
          <p role="status" className="rounded-lg border border-borda bg-white px-5 py-3 text-sm">
            {planejamento.MENSAGEM_PROCESSO_VINCULADO}
          </p>
        )}

        <div id="dfd" className="scroll-mt-4">
          <Cartao titulo="1. Documento de formalização de demanda (DFD)" acao={<SeloEtapa situacao={etapa("dfd").situacao} />}>
            <Pendencias bloqueios={etapa("dfd").bloqueios} avisos={etapa("dfd").avisos} />
            {processo.dfd && (
              <dl className="grid gap-3 px-5 py-4 text-sm sm:grid-cols-3">
                <div><dt className="text-texto-suave">Unidade requisitante</dt><dd>{processo.dfd.unidadeRequisitante || "—"}</dd></div>
                <div><dt className="text-texto-suave">Responsável</dt><dd>{processo.dfd.responsavel || "—"}</dd></div>
                <div><dt className="text-texto-suave">Data prevista · prioridade</dt><dd>{formatarData(processo.dfd.dataPrevista || null)} · {rotuloPrioridade[processo.dfd.prioridade]}</dd></div>
                <div className="sm:col-span-3"><dt className="text-texto-suave">Itens</dt><dd>{processo.dfd.itens.length} item(ns) · salvo em {formatarDataHora(processo.dfdSalvoEm)}</dd></div>
              </dl>
            )}
            {pode && (
              <details className="border-t border-borda" open={!processo.dfd}>
                <summary className="cursor-pointer px-5 py-3 text-sm font-semibold">{processo.dfd ? "Editar DFD" : "Preencher DFD"}</summary>
                <FormularioControle rota={ROTA} acao="salvar_dfd" campos={campos} botao="Salvar DFD">
                  <CampoControle rotulo="Unidade requisitante"><input name="unidadeRequisitante" maxLength={160} defaultValue={dfd.unidadeRequisitante} className={campoControle} /></CampoControle>
                  <CampoControle rotulo="Responsável pela demanda"><input name="responsavel" maxLength={160} defaultValue={dfd.responsavel} className={campoControle} /></CampoControle>
                  <CampoControle rotulo="Descrição da necessidade" amplo><textarea name="descricaoNecessidade" rows={3} maxLength={4000} defaultValue={dfd.descricaoNecessidade} className={campoControle} /></CampoControle>
                  <CampoControle rotulo="Justificativa" amplo><textarea name="justificativa" rows={3} maxLength={4000} defaultValue={dfd.justificativa} className={campoControle} /></CampoControle>
                  <CampoControle rotulo="Data prevista"><input name="dataPrevista" type="date" defaultValue={dfd.dataPrevista} className={campoControle} /></CampoControle>
                  <CampoControle rotulo="Prioridade">
                    <select name="prioridade" required defaultValue={dfd.prioridade} className={campoControle}>
                      {Object.entries(rotuloPrioridade).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
                    </select>
                  </CampoControle>
                  <fieldset className="sm:col-span-2">
                    <legend className="text-sm font-medium">Itens</legend>
                    <p className="mt-1 text-xs text-texto-suave">Linhas em branco são ignoradas. O valor unitário é opcional: pode vir da pesquisa de preços.</p>
                    {linhasItens.map((linha, i) => (
                      <div key={i} className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_7rem_7rem_9rem]">
                        <input name="itemDescricao" aria-label={`Descrição do item ${i + 1}`} placeholder="Descrição" maxLength={600} defaultValue={linha?.descricao} className={campoControle} />
                        <input name="itemQuantidade" aria-label={`Quantidade do item ${i + 1}`} placeholder="Quantidade" inputMode="decimal" maxLength={16} defaultValue={linha?.quantidade ? String(linha.quantidade).replace(".", ",") : ""} className={campoControle} />
                        <input name="itemUnidade" aria-label={`Unidade de medida do item ${i + 1}`} placeholder="Unidade" maxLength={40} defaultValue={linha?.unidade} className={campoControle} />
                        <input name="itemValor" aria-label={`Valor unitário estimado do item ${i + 1}, em reais`} placeholder="Valor unitário (R$)" inputMode="decimal" maxLength={16} defaultValue={linha?.valorUnitarioEstimado === undefined ? "" : linha.valorUnitarioEstimado.toFixed(2).replace(".", ",")} className={campoControle} />
                      </div>
                    ))}
                  </fieldset>
                </FormularioControle>
              </details>
            )}
            {!pode && !processo.dfd && <Vazio titulo="DFD não preenchido" texto="A unidade de controle ainda não registrou a demanda." />}
          </Cartao>
        </div>

        <div id="precos" className="scroll-mt-4">
          <Cartao titulo="2. Pesquisa de preços" acao={<SeloEtapa situacao={etapa("precos").situacao} />}>
            <Pendencias bloqueios={etapa("precos").bloqueios} avisos={etapa("precos").avisos} />
            {analise && (
              <>
                <div className="grid gap-4 px-5 py-4 sm:grid-cols-3">
                  <Indicador rotulo="Valor total estimado" valor={numero(analise.valorTotal)} detalhe="Soma de quantidade × valor de referência de cada item" tom="primario" />
                  <Indicador rotulo="Itens com valor de referência" valor={`${analise.itens.filter((i) => i.valorTotal !== null).length} de ${analise.itens.length}`} detalhe={`Método: ${planejamento.ROTULO_METODO[analise.metodo]}`} />
                  <Indicador rotulo="Cotações consideradas" valor={String(analise.itens.reduce((n, i) => n + (i.analise?.consideradas.length ?? 0), 0))} detalhe={`${excluidas.length} excluída(s)`} />
                </div>
                <Tabela colunas={[{ rotulo: "Item" }, { rotulo: "Quantidade", alinhar: "direita" }, { rotulo: "Referência unitária", alinhar: "direita" }, { rotulo: "Cotações" }, { rotulo: "Valor do item", alinhar: "direita" }]}>
                  {analise.itens.map((i) => (
                    <tr key={i.indice}>
                      <td className="px-5 py-3">{i.indice + 1}. {i.descricao}</td>
                      <td className="tabular px-5 py-3 text-right">{i.quantidade > 0 ? `${String(i.quantidade).replace(".", ",")} ${i.unidade}` : "—"}</td>
                      <td className="tabular px-5 py-3 text-right">{numero(i.analise?.estimativa ?? null)}</td>
                      <td className="px-5 py-3 text-texto-suave">
                        {i.analise
                          ? `${i.analise.consideradas.length} considerada(s), ${i.analise.excluidas.length} excluída(s) · CV ${i.analise.coeficienteVariacao === null ? "—" : `${i.analise.coeficienteVariacao.toFixed(1).replace(".", ",")}%`} · menor ${numero(i.analise.menor)} · maior ${numero(i.analise.maior)}`
                          : "Sem cotação"}
                      </td>
                      <td className="tabular px-5 py-3 text-right">{numero(i.valorTotal)}</td>
                    </tr>
                  ))}
                </Tabela>
                <p className="px-5 py-3 text-xs text-texto-suave">
                  {analise.criterios} Analisado em {formatarDataHora(processo.analiseEm)}. Referência: {analise.fundamento} {analise.aviso}
                </p>
                {excluidas.length > 0 && (
                  <div className="border-t border-borda">
                    <h3 className="px-5 pt-3 text-sm font-semibold">Cotações excluídas da análise</h3>
                    <Tabela colunas={[{ rotulo: "Item" }, { rotulo: "Fonte" }, { rotulo: "Data" }, { rotulo: "Valor", alinhar: "direita" }, { rotulo: "Motivo" }]}>
                      {excluidas.map((e, i) => (
                        <tr key={i}>
                          <td className="px-5 py-3">{e.item}</td>
                          <td className="px-5 py-3">{e.cotacao.fonte}</td>
                          <td className="px-5 py-3">{formatarData(e.cotacao.data)}</td>
                          <td className="tabular px-5 py-3 text-right">{formatarMoeda(e.cotacao.valor)}</td>
                          <td className="px-5 py-3"><Selo tom="alerta">{planejamento.ROTULO_EXCLUSAO[e.motivo]}</Selo> <span className="text-texto-suave">{e.detalhe}</span></td>
                        </tr>
                      ))}
                    </Tabela>
                  </div>
                )}
              </>
            )}
            {cotacoes.length ? (
              <div className="border-t border-borda">
                <h3 className="px-5 pt-3 text-sm font-semibold">Cotações registradas</h3>
                <ul className="divide-y divide-borda">
                  {cotacoes.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-4 text-sm">
                      <div className="min-w-0 flex-1 basis-64 px-5 py-3">
                        <p className="font-medium">{c.fonte} · <span className="tabular">{formatarMoeda(c.valor)}</span></p>
                        <p className="text-xs text-texto-suave">Item {c.itemIndice + 1}{itensCotacao[c.itemIndice] ? ` (${itensCotacao[c.itemIndice]!.descricao.slice(0, 60)})` : ""} · {rotuloFonte.get(c.tipo)?.rotulo} ({rotuloFonte.get(c.tipo)?.fundamento}) · {formatarData(c.data)}</p>
                      </div>
                      {pode && <FormularioControle rota={ROTA} acao="remover_cotacao" campos={{ ...campos, cotacaoId: c.id }} botao="Remover" />}
                    </li>
                  ))}
                </ul>
              </div>
            ) : <Vazio titulo="Nenhuma cotação" texto="Registre as cotações da pesquisa; a análise é refeita a cada alteração." />}
            {pode && (
              <>
                <details className="border-t border-borda" open={!cotacoes.length}>
                  <summary className="cursor-pointer px-5 py-3 text-sm font-semibold">Registrar cotação</summary>
                  <FormularioControle rota={ROTA} acao="registrar_cotacao" campos={campos} botao="Registrar e analisar">
                    <CampoControle rotulo="Item do DFD" amplo dica="Cada cotação vale para um item; o valor total soma quantidade × referência de todos os itens.">
                      <select name="itemIndice" required defaultValue="0" className={campoControle}>
                        {itensCotacao.map((item, i) => <option key={i} value={i}>{i + 1}. {item.descricao.slice(0, 90)}</option>)}
                      </select>
                    </CampoControle>
                    <CampoControle rotulo="Fonte" amplo dica="Identifique de onde veio o preço (painel, contrato, publicação ou fornecedor consultado).">
                      <input name="fonte" required maxLength={200} className={campoControle} />
                    </CampoControle>
                    <CampoControle rotulo="Parâmetro (art. 23, §1º)" amplo>
                      <select name="tipo" required className={campoControle}>
                        {planejamento.FONTES_PRECO.map((f) => <option key={f.tipo} value={f.tipo}>{f.rotulo} ({f.fundamento})</option>)}
                      </select>
                    </CampoControle>
                    <CampoControle rotulo="Valor unitário (R$)"><input name="valor" required inputMode="decimal" maxLength={16} className={campoControle} /></CampoControle>
                    <CampoControle rotulo="Data da cotação"><input name="data" type="date" required className={campoControle} /></CampoControle>
                  </FormularioControle>
                </details>
                {cotacoes.length > 0 && (
                  <details className="border-t border-borda">
                    <summary className="cursor-pointer px-5 py-3 text-sm font-semibold">Alterar método de cálculo</summary>
                    <FormularioControle rota={ROTA} acao="definir_metodo" campos={campos} botao="Recalcular">
                      <CampoControle rotulo="Método" dica="Registre no processo a justificativa da escolha.">
                        <select name="metodo" required defaultValue={processo.metodoPreco} className={campoControle}>
                          {planejamento.METODOS_PRECO.map((m) => <option key={m} value={m}>{planejamento.ROTULO_METODO[m]}</option>)}
                        </select>
                      </CampoControle>
                    </FormularioControle>
                  </details>
                )}
              </>
            )}
          </Cartao>
        </div>

        {documentosDaFase.map(({ tipo, salvo, campos: camposDoc, acao, impedimentos, titulo, nota }) => (
          <div key={tipo} id={tipo} className="scroll-mt-4">
            <Cartao titulo={titulo} acao={<SeloEtapa situacao={etapa(tipo).situacao} />}>
              <Pendencias bloqueios={etapa(tipo).bloqueios} avisos={etapa(tipo).avisos} />
              {salvo ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                    <p>
                      <Selo tom={salvo.status === "concluido" ? "sucesso" : "alerta"}>{salvo.status === "concluido" ? "Minuta concluída" : "Minuta em elaboração"}</Selo>
                      <span className="ml-2 text-texto-suave">Versão {salvo.versao} · gerado em {formatarDataHora(salvo.geradoEm)}</span>
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <LinkBaixar processoId={id} tipo={tipo}>Baixar Markdown</LinkBaixar>
                      <LinkBaixar processoId={id} tipo={tipo} formato="docx">Baixar Word</LinkBaixar>
                    </div>
                  </div>
                  <p className="border-t border-borda px-5 py-3 text-xs text-texto-suave">{salvo.aviso}</p>
                  <Secoes secoes={salvo.secoes} />
                </>
              ) : (
                <p className="px-5 py-4 text-sm text-texto-suave">{nota}</p>
              )}
              {pode && !impedimentos.length && (
                <details open={!salvo}>
                  <summary className="cursor-pointer px-5 py-3 text-sm font-semibold">{salvo ? `Gerar ${planejamento.ROTULO_ETAPA[tipo]} novamente` : `Gerar ${planejamento.ROTULO_ETAPA[tipo]}`}</summary>
                  <FormularioControle rota={ROTA} acao={acao} campos={campos} botao={`Gerar ${planejamento.ROTULO_ETAPA[tipo]}`}>
                    <CamposDocumento campos={camposDoc} valores={salvo?.insumos ?? {}} />
                  </FormularioControle>
                </details>
              )}
            </Cartao>
          </div>
        ))}

        <Cartao titulo="Licitação">
          {travado ? (
            <p className="px-5 py-4 text-sm">
              Processo vinculado à licitação {vinculada
                ? <><Link href={`/licitacoes/${vinculada.id}`} className={linkControle}>{vinculada.numero}</Link><span className="text-texto-suave"> · {vinculada.objeto}</span></>
                : <Link href={`/licitacoes/${processo.licitacaoId}`} className={linkControle}>cadastrada</Link>}
              . Enquanto durar o vínculo, DFD, cotações, ETP e TR não podem ser alterados, e a licitação não pode ser excluída.
            </p>
          ) : (
            <p className="px-5 py-4 text-sm text-texto-suave">
              {impedimentosVinculo.length
                ? "O vínculo com a licitação é liberado quando o TR estiver concluído (Lei 14.133/2021, art. 18, caput, II)."
                : "TR concluído: o processo pode ser vinculado a uma licitação cadastrada. Depois do vínculo, DFD, cotações, ETP e TR ficam travados até desvincular."}
            </p>
          )}
          {gestor && travado && (contratoGerado
            ? <p className="px-5 pb-4 text-sm text-texto-suave">A licitação já gerou um contrato: o vínculo não pode mais ser desfeito.</p>
            : <FormularioControle rota={ROTA} acao="desvincular_licitacao" campos={campos} botao="Desvincular licitação" />
          )}
          {gestor && !travado && !impedimentosVinculo.length && (licitacoes.length ? (
            <FormularioControle rota={ROTA} acao="vincular_licitacao" campos={campos} botao="Vincular à licitação">
              <CampoControle rotulo="Licitação" amplo dica="Cada licitação só pode estar vinculada a um processo.">
                <select name="licitacaoId" required defaultValue="" className={campoControle}>
                  <option value="" disabled>Selecione</option>
                  {licitacoes.map((l) => <option key={l.id} value={l.id}>{l.numero} · {l.objeto.slice(0, 90)}</option>)}
                </select>
              </CampoControle>
            </FormularioControle>
          ) : (
            <p className="px-5 pb-4 text-sm">Nenhuma licitação cadastrada. <Link href="/licitacoes" className={linkControle}>Cadastrar licitação</Link></p>
          ))}
        </Cartao>

        {vinculada && trConcluidoParaEdital(tr, processo.revisao) && (
          <Cartao titulo="Minuta de edital">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <p className="text-sm text-texto-suave">Minuta para conferência e assinatura do responsável.</p>
              <div className="flex flex-wrap gap-3">
                <LinkBaixar processoId={id} tipo="edital">Baixar Markdown</LinkBaixar>
                <LinkBaixar processoId={id} tipo="edital" formato="docx">Baixar Word</LinkBaixar>
              </div>
            </div>
          </Cartao>
        )}
      </div>
    </>
  );
}
