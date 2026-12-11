import { NovoAditivo } from "@/components/novo-aditivo";
import { listarAditivos, PODE_GERIR_ADITIVOS } from "@/lib/aditivos";
import { ReajusteContratual } from "@/components/reajuste-contratual";
import { listarReajustes, PODE_GERIR_REAJUSTE } from "@/lib/reajuste";
import { CronogramaFisicoFinanceiro } from "@/components/cronograma-fisico-financeiro";
import { listarCronograma, PODE_GERIR_CRONOGRAMA, PODE_VER_CRONOGRAMA } from "@/lib/cronograma";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, count, desc, or, sql, isNull } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { contrato, itemContratado, medicao, evidencia, designacao, usuario, penalidade, eventoAuditoria } from "@contratacao/db/schema";
import { getSessao } from "@/lib/sessao";
import { formatarMoeda, formatarData, formatarCnpj, formatarDataHora } from "@/lib/formatar";
import { Cabecalho, Cartao, Indicador, Selo, Tabela, Vazio } from "@/components/ui";
import { MapaObra } from "@/components/mapa-obra";
import { EnviarEvidencia } from "@/components/enviar-evidencia";
import { EditorItens, DesignarFiscal } from "@/components/gestao-contrato";
import { NaturezaContrato } from "@/components/natureza-contrato";
import { continuoParaEntrada, origemNaturezaPncp } from "@/lib/natureza-contrato";
import { EquipeFiscalizacao } from "@/components/equipe-fiscalizacao";
import { PODE_GERIR_EQUIPE, ROTULO_FUNCAO, listarEquipe } from "@/lib/equipe";
import { FUNCOES_EQUIPE } from "@contratacao/db/schema";
import { GarantiaContratual } from "@/components/garantia-contratual";
import { RiscosExecucao } from "@/components/riscos-execucao";
import { PODE_GERIR_RISCO, PODE_VER_RISCO, listarRiscos } from "@/lib/riscos";
import { PODE_USAR_DIARIO } from "@/lib/diario-obra";
import { fiscalPodeOperar } from "@/lib/designacao";
import { PODE_GERIR_GARANTIA, listarGarantias } from "@/lib/garantia";
import { MODALIDADES_GARANTIA } from "@contratacao/db/schema";
import { cronograma, garantia as dominioGarantia, risco as dominioRisco } from "@contratacao/domain";
import { IndicadoresImr } from "@/components/indicadores-imr";
import { PODE_GERIR_IMR, listarIndicadores } from "@/lib/imr";
import { CicloContratacao } from "@/components/ciclo-contratacao";
import { BaixarRelatorioFiscalizacao } from "@/components/baixar-relatorio-fiscalizacao";
import { carregarCiclo } from "@/lib/ciclo-carga";
import { aditivos as dominioAditivos, prorrogacao as dominioProrrogacao } from "@contratacao/domain/src";
import { curvaAbc } from "@contratacao/domain/src/orcamento-obra";
import { EncerramentoContrato } from "@/components/encerramento-contrato";
import { carregarChecklistEncerramento } from "@/lib/encerramento-contrato";
import { encerramento, hojeISO, reajuste } from "@contratacao/domain";

const medSel = { rascunho: ["neutro", "Rascunho"], submetida: ["alerta", "Submetida"], aprovada: ["sucesso", "Aprovada"], rejeitada: ["erro", "Rejeitada"] } as const;

export default async function PaginaContrato({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ reforma?: string }> }) {
  const { id } = await params;
  const simulaReforma = (await searchParams).reforma === "1";
  const sessao = await getSessao();
  return comOrganizacao(sessao.organizacaoId, async (db) => {
  const org = sessao.organizacaoId;
  const [c] = await db.select().from(contrato).where(and(eq(contrato.id, id), eq(contrato.organizacaoId, org)));
  if (!c) notFound();

  const [eventoNatureza] = c.pncpNumeroControle && (c.continuo !== null || c.reformaEdificioEquipamento)
    ? await db.select({ tipo: eventoAuditoria.tipo, payload: eventoAuditoria.payload }).from(eventoAuditoria)
      .where(and(
        eq(eventoAuditoria.organizacaoId, org),
        eq(eventoAuditoria.entidade, "contrato"),
        eq(eventoAuditoria.entidadeId, id),
        or(eq(eventoAuditoria.tipo, "criacao"), and(
          eq(eventoAuditoria.tipo, "alteracao"),
          sql`${eventoAuditoria.payload}::jsonb ->> 'campo' = 'natureza'`,
        )),
      )).orderBy(desc(eventoAuditoria.sequencia)).limit(1)
    : [];
  const inferida = origemNaturezaPncp(eventoNatureza, c);

  const itens = await db.select().from(itemContratado).where(and(eq(itemContratado.contratoId, id), eq(itemContratado.organizacaoId, org))).orderBy(itemContratado.ordem);
  const medicoes = await db.select().from(medicao).where(and(eq(medicao.contratoId, id), eq(medicao.organizacaoId, org))).orderBy(medicao.numero);
  const evidencias = await db.select().from(evidencia).where(and(eq(evidencia.contratoId, id), eq(evidencia.organizacaoId, org), isNull(evidencia.diarioObraId)));

  const fiscais = await db.select({ id: usuario.id, nome: usuario.nome }).from(usuario).where(and(eq(usuario.organizacaoId, org), eq(usuario.papel, "fiscal")));
  const [desig] = await db.select().from(designacao).where(and(eq(designacao.contratoId, id), eq(designacao.ativo, "sim"))).limit(1);
  const [[qtdPenalidades], adits] = await Promise.all([
    db.select({ n: count() }).from(penalidade).where(and(eq(penalidade.contratoId, id), eq(penalidade.organizacaoId, org))),
    listarAditivos(db, org, id),
  ]);
  const novaVigencia = dominioAditivos.ultimaAlteracaoVigencia(adits);
  const dataFimVigente = novaVigencia?.vigenciaFim ?? c.dataFim;
  const reforma = dominioAditivos.reformaEfetiva(c.reformaEdificioEquipamento, simulaReforma);
  const lim = dominioAditivos.calcularLimiteAlteracoes({ valorInicial: c.valorGlobal, aditivos: adits, reforma });
  const piorLimite = lim.situacaoAcrescimo === "excedido" || lim.situacaoSupressao === "excedido" ? "excedido" : lim.situacaoAcrescimo === "atencao" || lim.situacaoSupressao === "atencao" ? "atencao" : "ok";
  const equipe = sessao.papel === "fornecedor" ? [] : await listarEquipe(db, org, id);
  const garantias = sessao.papel === "fornecedor" ? [] : await listarGarantias(db, org, id);
  const fiscalComAcesso = sessao.papel !== "fiscal" || await fiscalPodeOperar(db, org, sessao.usuarioId, id);
  const verRiscos = PODE_VER_RISCO.includes(sessao.papel) && fiscalComAcesso;
  const riscos = verRiscos ? await listarRiscos(db, org, id) : [];
  const verCronograma = PODE_VER_CRONOGRAMA.includes(sessao.papel) && fiscalComAcesso;
  const previsoes = verCronograma ? await listarCronograma(db, org, id) : [];
  const indicadoresImr = sessao.papel === "fornecedor" ? [] : await listarIndicadores(db, org, id);
  const elos = await carregarCiclo(db, org, sessao.papel, { contratoId: c.id });
  const fiscalAtual = fiscais.find((f) => f.id === c.fiscalId);
  const podeDesignar = ["administrador", "controlador"].includes(sessao.papel);
  const podeEditar = ["administrador", "controlador", "fiscal"].includes(sessao.papel);
  const ehObra = c.categoria === "engenharia";
  const fiscalDesignado = sessao.papel !== "fiscal" || await fiscalPodeOperar(db, org, sessao.usuarioId, id, true);
  const verDiario = ehObra && PODE_USAR_DIARIO.includes(sessao.papel) && fiscalDesignado;
  const gerirAditivos = PODE_GERIR_ADITIVOS.includes(sessao.papel) && fiscalDesignado;
  const verReajuste = PODE_GERIR_REAJUSTE.includes(sessao.papel) && fiscalDesignado;
  const registrosReajuste = verReajuste ? await listarReajustes(db, org, id) : [];
  // Contínuo vale pelo cadastro quando informado; só sem a informação cai na presunção pela natureza ("servico"). A data de assinatura é a referência de início.
  const natureza = dominioProrrogacao.resolverContinuo(c.continuo, c.categoria);
  const hoje = hojeISO();
  const checklist = sessao.papel !== "fornecedor" && encerramento.exibirChecklistEncerramento({ ...c, dataFim: dataFimVigente }, hoje)
    ? await carregarChecklistEncerramento(db, org, c, { medicoes, garantias })
    : null;
  const prorr = c.situacao === "vigente"
    ? dominioProrrogacao.avaliarProrrogacao({ dataInicio: c.dataAssinatura, dataFimAtual: dataFimVigente, continuo: natureza.continuo, hoje })
    : null;
  const janelaSel = { antecipada: ["neutro", "Janela antecipada"], planejar: ["alerta", "Hora de planejar"], urgente: ["erro", "Urgente"], vencido: ["erro", "Prazo vencido"] } as const;
  const medido = medicoes.filter((m) => m.situacao === "aprovada").reduce((s, m) => s + Number(m.valorLiquido), 0);
  const pct = Number(c.valorGlobal) > 0 ? Math.min(100, (medido / Number(c.valorGlobal)) * 100) : 0;

  return (
    <>
      <p className="mb-2 text-sm"><Link href="/contratos" className="text-texto-suave hover:text-primario">← Contratos</Link></p>
      <Cabecalho
        titulo={`Contrato ${c.numero}`}
        descricao={c.objeto}
        acao={
          <div className="flex items-center gap-3">
            <Selo tom={c.situacao === "vigente" ? "sucesso" : c.situacao === "suspenso" ? "alerta" : "neutro"}>{c.situacao}</Selo>
            {c.reformaEdificioEquipamento && <Selo tom="primario">Reforma de edifício ou de equipamento</Selo>}
            {piorLimite !== "ok" && (
              <Link href={`/contratos/${c.id}/aditivos${simulaReforma ? "?reforma=1" : ""}`} title="Limite de alterações do art. 125 da Lei 14.133/2021">
                <Selo tom={piorLimite === "excedido" ? "erro" : "alerta"}>{piorLimite === "excedido" ? "Limite de aditivos excedido" : "Aditivos perto do limite"}</Selo>
              </Link>
            )}
            {sessao.papel !== "fornecedor" && (
              <a href={`/api/contratos/${c.id}/dossie`} className="inline-flex items-center gap-2 rounded-lg bg-marinho px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-marinho-2">
                Gerar dossiê (PDF)
              </a>
            )}
          </div>
        }
      />

      {sessao.papel !== "fornecedor" && (
        <div className="mb-4 text-sm">
          <p className="flex flex-wrap items-center gap-x-2">
            <strong>Minuta de contrato:</strong>
            <a href={`/api/contratos/${c.id}/minuta`} className="font-medium text-primario hover:underline">Baixar Markdown</a>
            <span aria-hidden="true">|</span>
            <a href={`/api/contratos/${c.id}/minuta?formato=docx`} className="font-medium text-primario hover:underline">Baixar Word</a>
          </p>
          <p className="mt-1 text-texto-suave">Minuta para conferência e assinatura do responsável.</p>
        </div>
      )}

      {sessao.papel !== "fornecedor" && (
        <div className="mb-4 text-sm">
          <p className="flex flex-wrap items-center gap-x-2">
            <strong>Minuta de portaria de designação de gestor e fiscais:</strong>
            <a href={`/api/contratos/${c.id}/portaria?formato=md`} className="font-medium text-primario hover:underline">Baixar Markdown</a>
            <span aria-hidden="true">|</span>
            <a href={`/api/contratos/${c.id}/portaria?formato=docx`} className="font-medium text-primario hover:underline">Baixar Word</a>
          </p>
          <p className="mt-1 text-texto-suave">Minuta para conferência e assinatura pela autoridade competente.</p>
        </div>
      )}

      <CicloContratacao elos={elos} />

      <p className="mb-4 text-sm"><Link href={`/contratos/${c.id}/linha-do-tempo`} className="font-medium text-primario hover:underline">Linha do tempo</Link></p>

      {verDiario && (
        <p className="mb-4 text-sm"><Link href={`/contratos/${c.id}/diario`} className="font-medium text-primario hover:underline">Diário de obra</Link></p>
      )}

      {sessao.papel !== "fornecedor" && (
        <BaixarRelatorioFiscalizacao contratoId={c.id} competenciaInicial={medicoes.at(-1)?.competencia} />
      )}

      <div id="execucao-financeira" className="scroll-mt-20 grid gap-4 sm:grid-cols-3">
        <Indicador rotulo="Valor global" valor={formatarMoeda(c.valorGlobal)} tom="primario" />
        <Indicador rotulo="Medido e aprovado" valor={formatarMoeda(medido)} detalhe={`${pct.toFixed(1)}% do contrato`} tom="sucesso" />
        <Indicador rotulo="Vigência" valor={formatarData(dataFimVigente)} detalhe={`Assinado em ${formatarData(c.dataAssinatura)}`} />
      </div>

      <div className="mt-4" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Execução financeira">
        <div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-primario" style={{ width: `${pct}%` }} /></div>
      </div>

      {checklist && <EncerramentoContrato contratoId={c.id} itens={checklist} />}

      {(inferida.continuo || inferida.reforma) && (
        <ul className="mt-4 space-y-1 text-sm text-texto-suave">
          {inferida.continuo && <li>Serviço ou fornecimento contínuo: {c.continuo ? "sim" : "não"}. <Selo tom="neutro">Inferido do PNCP</Selo></li>}
          {inferida.reforma && <li>Reforma de edifício ou de equipamento. <Selo tom="neutro">Inferido do PNCP</Selo></li>}
        </ul>
      )}

      {podeEditar && <NaturezaContrato contratoId={c.id} continuoInicial={continuoParaEntrada(c.continuo)} reformaInicial={c.reformaEdificioEquipamento} />}

      {prorr && sessao.papel !== "fornecedor" && (
        <Cartao titulo="Prorrogação (art. 107)" id="prorrogacao" className="mt-6" acao={<Selo tom={janelaSel[prorr.janela][0]}>{janelaSel[prorr.janela][1]}</Selo>}>
          <div className="px-5 py-4 text-sm">
            {prorr.aviso && <p role="status" className="mb-3 rounded-lg bg-alerta-suave px-3 py-2 text-alerta">{prorr.aviso}</p>}
            <p className="mb-3 text-xs text-texto-suave">{natureza.presumido ? `Contínuo: presumido pela natureza (${c.categoria}); confira. ` : `Contínuo: ${natureza.continuo ? "sim" : "não"}, conforme o cadastro. `}Início da contagem: data de assinatura.</p>
            <dl className="grid gap-4 sm:grid-cols-3">
              <div><dt className="text-xs text-texto-suave">Dias para o fim da vigência</dt><dd className="tabular font-medium">{prorr.diasParaFim < 0 ? `Vencido há ${-prorr.diasParaFim} dias` : `${prorr.diasParaFim} dias`}</dd></div>
              <div><dt className="text-xs text-texto-suave">Limite decenal</dt><dd className="tabular font-medium">{formatarData(prorr.limiteDecenal)}</dd></div>
              <div><dt className="text-xs text-texto-suave">Prorrogável até</dt><dd className="tabular font-medium">{formatarData(prorr.novaDataFimMaxima)}</dd></div>
            </dl>
            <p className="mt-4 font-medium">Requisitos a confirmar pelo gestor</p>
            <ul className="mt-1 space-y-1">
              {prorr.requisitos.map((r) => (
                <li key={r.id} className="flex items-start gap-2"><span aria-hidden="true">☐</span><span>{r.texto} <span className="text-xs text-texto-suave">({r.fonte})</span></span></li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-texto-suave">Apenas exibição: a confirmação é feita pelo gestor, fora do sistema.</p>
            {gerirAditivos && <p className="mt-3"><Link href="#aditivos" className="font-semibold text-primario hover:underline">Registrar aditivo de prorrogação</Link></p>}
          </div>
        </Cartao>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Cartao titulo="Fornecedor" className="lg:col-span-1">
          <dl className="space-y-3 px-5 py-4 text-sm">
            <div><dt className="text-xs text-texto-suave">Razão social</dt><dd className="font-medium">{c.fornecedorNome}</dd></div>
            <div><dt className="text-xs text-texto-suave">CNPJ</dt><dd className="tabular">{formatarCnpj(c.fornecedorCnpj)}</dd></div>
            <div><dt className="text-xs text-texto-suave">Fiscal</dt><dd className="font-medium">{fiscalAtual?.nome ?? "Não designado"}</dd>{desig && <dd className="text-xs text-texto-suave">{desig.portaria}</dd>}</div>
          </dl>
          {podeDesignar && fiscais.length > 0 && <DesignarFiscal contratoId={c.id} fiscais={fiscais} atualId={c.fiscalId} />}
        </Cartao>

        <Cartao titulo="Itens contratados" className="lg:col-span-2">
          {itens.length === 0 ? <Vazio titulo="Sem itens" texto="Os itens e quantitativos do contrato aparecerão aqui." /> : (
            <Tabela colunas={[{ rotulo: "Item" }, { rotulo: "Qtd.", alinhar: "direita" }, { rotulo: "Unitário", alinhar: "direita" }, { rotulo: "Total", alinhar: "direita" }]}>
              {itens.map((i) => (
                <tr key={i.id}>
                  <td className="px-5 py-3">{i.descricao}</td>
                  <td className="tabular px-5 py-3 text-right">{Number(i.quantidadeTotal).toLocaleString("pt-BR")} {i.unidadeMedida}</td>
                  <td className="tabular px-5 py-3 text-right">{formatarMoeda(i.valorUnitario)}</td>
                  <td className="tabular px-5 py-3 text-right font-medium">{formatarMoeda(Number(i.quantidadeTotal) * Number(i.valorUnitario))}</td>
                </tr>
              ))}
            </Tabela>
          )}
          {podeEditar && medicoes.length === 0 && <EditorItens contratoId={c.id} valorGlobal={Number(c.valorGlobal)} itens={itens.map((i) => ({ descricao: i.descricao, unidade: i.unidadeMedida, quantidade: String(Number(i.quantidadeTotal)), valorUnitario: String(Number(i.valorUnitario)) }))} />}
        </Cartao>

        {itens.length >= 2 && (() => {
          const abc = curvaAbc(itens.map((i) => ({ descricao: i.descricao, quantidade: Number(i.quantidadeTotal), valorUnitario: Number(i.valorUnitario) })));
          const pct = (n: number) => `${n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
          return (
            <Cartao titulo="Curva ABC dos itens" className="lg:col-span-2">
              <p className="px-5 pt-4 text-sm text-texto-suave">
                Classe A: {abc.contagem.A} item(ns), {formatarMoeda(abc.valorPorClasse.A)} · Classe B: {abc.contagem.B}, {formatarMoeda(abc.valorPorClasse.B)} · Classe C: {abc.contagem.C}, {formatarMoeda(abc.valorPorClasse.C)}.
                {" "}Os itens da classe A concentram o valor e pedem medição e fiscalização mais cuidadosas.
              </p>
              <Tabela colunas={[{ rotulo: "Item" }, { rotulo: "Valor total", alinhar: "direita" }, { rotulo: "Participação", alinhar: "direita" }, { rotulo: "Acumulado", alinhar: "direita" }, { rotulo: "Classe", alinhar: "direita" }]}>
                {abc.linhas.map((l) => (
                  <tr key={l.indice}>
                    <td className="px-5 py-3">{l.descricao}</td>
                    <td className="tabular px-5 py-3 text-right">{formatarMoeda(l.valorTotal)}</td>
                    <td className="tabular px-5 py-3 text-right">{pct(l.participacao)}</td>
                    <td className="tabular px-5 py-3 text-right">{pct(l.acumulado)}</td>
                    <td className="px-5 py-3 text-right"><Selo tom={l.classe === "A" ? "erro" : l.classe === "B" ? "alerta" : "neutro"}>{l.classe}</Selo></td>
                  </tr>
                ))}
              </Tabela>
            </Cartao>
          );
        })()}
      </div>

      {sessao.papel !== "fornecedor" && (
        <Cartao titulo="Equipe de fiscalização" id="equipe" className="mt-6">
          <EquipeFiscalizacao
            contratoId={c.id}
            podeEditar={PODE_GERIR_EQUIPE.includes(sessao.papel)}
            funcoes={FUNCOES_EQUIPE.map((v) => ({ valor: v, rotulo: ROTULO_FUNCAO[v] }))}
            membros={equipe.map((m) => ({ id: m.id, funcao: m.funcao, rotulo: ROTULO_FUNCAO[m.funcao], nome: m.nome, matricula: m.matricula }))}
          />
        </Cartao>
      )}

      {sessao.papel !== "fornecedor" && (
        <Cartao titulo="Garantia contratual" id="garantia" className="mt-6">
          <GarantiaContratual
            contratoId={c.id}
            podeEditar={PODE_GERIR_GARANTIA.includes(sessao.papel)}
            modalidades={MODALIDADES_GARANTIA.map((v) => ({ valor: v, rotulo: dominioGarantia.ROTULO_MODALIDADE[v]! }))}
            itens={garantias.map((g) => {
              const sit = dominioGarantia.situacaoGarantia({ vencimento: g.vencimento, situacao: g.situacao }, hoje);
              const rotuloSit = { vencida: "Vencida", vence_em_breve: "Vence em até 30 dias", ok: "Vigente", liberada: "Liberada", executada: "Executada" }[sit];
              const perc = dominioGarantia.percentualSobreValorGlobal(g.valorCentavos, c.valorGlobal);
              return {
                id: g.id, rotuloModalidade: dominioGarantia.ROTULO_MODALIDADE[g.modalidade]!,
                valorTexto: (g.valorCentavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
                percentualTexto: perc === null ? null : `${perc.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`,
                emissor: g.emissor, numeroDocumento: g.numeroDocumento, inicio: g.inicio, vencimento: g.vencimento, situacao: g.situacao, rotuloSituacao: rotuloSit,
                avisoFimContrato: dominioGarantia.venceAntesDoFimDoContrato({ vencimento: g.vencimento, situacao: g.situacao }, dataFimVigente),
              };
            })}
          />
        </Cartao>
      )}

      {sessao.papel !== "fornecedor" && (
        <Cartao titulo="Reajuste" id="reajuste" className="mt-6 scroll-mt-6">
          {verReajuste ? (
            <ReajusteContratual contratoId={id} dataBase={c.dataBaseOrcamento}
              primeiraAnualidade={c.dataBaseOrcamento ? reajuste.primeiraAnualidade(c.dataBaseOrcamento) : null}
              registros={registrosReajuste} />
          ) : <p className="p-5 text-sm text-texto-suave">A gestão do reajuste é feita pelo administrador, controlador ou fiscal designado.</p>}
        </Cartao>
      )}

      {verCronograma && (
        <Cartao titulo="Cronograma físico-financeiro" id="cronograma" className="mt-6 scroll-mt-6">
          <CronogramaFisicoFinanceiro
            contratoId={id}
            previsoes={previsoes}
            curvaS={cronograma.compararCronograma(previsoes, medicoes, c.valorGlobal)}
            competenciaAtual={hoje.slice(0, 7)}
            podeEditar={PODE_GERIR_CRONOGRAMA.includes(sessao.papel)}
          />
        </Cartao>
      )}

      {verRiscos && (
        <Cartao titulo="Riscos da execução" id="riscos" className="mt-6">
          <RiscosExecucao
            contratoId={c.id}
            podeGerir={PODE_GERIR_RISCO.includes(sessao.papel)}
            podeAtualizar={sessao.papel === "fiscal" || PODE_GERIR_RISCO.includes(sessao.papel)}
            mapa={dominioRisco.mapaCalor(riscos)}
            alocacoes={dominioRisco.ALOCACOES_RISCO.map((v) => ({ valor: v, rotulo: dominioRisco.ROTULO_ALOCACAO[v] }))}
            situacoes={dominioRisco.SITUACOES_RISCO.map((v) => ({ valor: v, rotulo: dominioRisco.ROTULO_SITUACAO[v] }))}
            itens={riscos.map((r) => {
              const nivel = dominioRisco.nivelRisco(r.probabilidade, r.impacto);
              return { ...r, nivel, rotuloNivel: dominioRisco.ROTULO_NIVEL[nivel], rotuloAlocacao: dominioRisco.ROTULO_ALOCACAO[r.alocacao], rotuloSituacao: dominioRisco.ROTULO_SITUACAO[r.situacao] };
            })}
          />
        </Cartao>
      )}

      {sessao.papel !== "fornecedor" && (
        <Cartao titulo="Indicadores (IMR)" id="imr" className="mt-6">
          <IndicadoresImr
            contratoId={c.id}
            podeEditar={PODE_GERIR_IMR.includes(sessao.papel)}
            itens={indicadoresImr.map((i) => ({ id: i.id, nome: i.nome, descricao: i.descricao, meta: i.meta, pesoTexto: Number(i.peso).toLocaleString("pt-BR", { maximumFractionDigits: 2 }), ativo: i.ativo, faixas: i.faixas.map((x) => ({ ate: x.ate_percentual_atendido, fator: x.fator })) }))}
          />
        </Cartao>
      )}

      <Cartao titulo="Local da obra" className="mt-6" acao={ehObra ? <Selo tom="primario">Engenharia · mapa 3D</Selo> : undefined}>
        {ehObra ? (
          <MapaObra
            contratoId={c.id}
            endereco={c.enderecoObra}
            latitude={c.latitude != null ? Number(c.latitude) : null}
            longitude={c.longitude != null ? Number(c.longitude) : null}
            podeEditar={podeEditar}
          />
        ) : (
          <Vazio titulo="Contrato sem obra física" texto="O mapa 3D do local fica disponível para contratos de engenharia." />
        )}
      </Cartao>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Cartao titulo="Medições" id="medicoes" className="scroll-mt-6" acao={podeEditar && c.situacao === "vigente" ? <Link href={`/medicoes/nova?contrato=${c.id}`} className="text-xs font-semibold text-primario hover:underline">+ Nova medição</Link> : undefined}>
          {medicoes.length === 0 ? <Vazio titulo="Nenhuma medição" texto="As medições mensais do contrato serão listadas aqui." /> : (
            <Tabela colunas={[{ rotulo: "Nº" }, { rotulo: "Competência" }, { rotulo: "Líquido", alinhar: "direita" }, { rotulo: "Situação" }]}>
              {medicoes.map((m) => { const [tom, rot] = medSel[m.situacao]; return (
                <tr key={m.id}><td className="px-5 py-3 font-medium"><Link href={`/medicoes/${m.id}`} className="text-primario hover:underline">{m.numero}</Link></td><td className="tabular px-5 py-3">{formatarData(m.competencia)}</td><td className="tabular px-5 py-3 text-right">{formatarMoeda(m.valorLiquido)}</td><td className="px-5 py-3"><Selo tom={tom}>{rot}</Selo></td></tr>
              ); })}
            </Tabela>
          )}
        </Cartao>
        <Cartao titulo="Evidências">
          {podeEditar && <div className="border-b border-borda"><EnviarEvidencia contratoId={c.id} /></div>}
          {evidencias.length === 0 ? <Vazio titulo="Nenhuma evidência" texto="Fotos, documentos e planilhas anexados serão listados com hash SHA-256." /> : (
            <ul className="divide-y divide-borda">
              {evidencias.map((e) => (
                <li key={e.id} className="px-5 py-3">
                  <a href={`/api/evidencias/${e.id}/arquivo`} target="_blank" rel="noopener" className="text-sm font-medium text-primario hover:underline">{e.nomeArquivo}</a>
                  {e.observacao && <p className="text-xs text-texto-suave">{e.observacao}</p>}
                  <p className="text-xs text-texto-suave">{formatarDataHora(e.criadoEm)} · <code className="font-mono">{e.sha256.slice(0, 12)}</code></p>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>

      <section id="aditivos" className="mt-6">
        <Cartao titulo="Aditivos" acao={<Link href={`/contratos/${c.id}/aditivos${simulaReforma ? "?reforma=1" : ""}`} className="text-sm font-semibold text-primario hover:underline">Ver registros e minutas ({adits.length})</Link>}>
          {novaVigencia && <p className="px-5 py-3 text-sm">Vigência até {formatarData(dataFimVigente)} pelo aditivo nº {novaVigencia.numero}.</p>}
          {gerirAditivos && <NovoAditivo contratoId={c.id} limiteDecenalFim={natureza.continuo ? prorr?.novaDataFimMaxima : undefined} />}
        </Cartao>
      </section>

      <Cartao titulo="Penalidades" className="mt-6">
        <div className="px-5 py-4">
          <Link href={`/contratos/${c.id}/penalidades`} className="flex items-center justify-between rounded-lg border border-borda px-4 py-3 text-sm font-medium hover:bg-slate-50">
            <span>Penalidades e contraditório</span>
            <span className="tabular font-semibold text-primario">{qtdPenalidades?.n ?? 0}</span>
          </Link>
        </div>
      </Cartao>

      <Cartao titulo="Execução orçamentária" className="mt-6" acao={<Link href={`/contratos/${c.id}/execucao`} className="text-xs font-semibold text-primario hover:underline">Ver funil</Link>}>
        <div className="grid gap-4 px-5 py-4 sm:grid-cols-3">
          <Link
            href={`/contratos/${c.id}/execucao`}
            className="flex items-center justify-between rounded-lg border border-borda px-4 py-3 text-sm font-medium hover:bg-slate-50"
          >
            <span>Empenho → Liquidação → Pagamento</span>
            <span className="tabular font-semibold text-primario">Funil</span>
          </Link>
        </div>
      </Cartao>
    </>
  );
  });
}
