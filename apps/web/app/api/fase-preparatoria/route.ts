import { NextResponse } from "next/server";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import type { Tx } from "@contratacao/db/client";
import {
  contrato, cotacoesPreco, documentosPreparatorios, itensPlano, licitacao, processosPreparatorios,
  type DfdPreparatorio,
} from "@contratacao/db/schema";
import { planejamento } from "@contratacao/domain";
import {
  CAMPOS_ETP, CAMPOS_TR, FUNDAMENTO_PRECOS, INCISOS_JUSTIFICAVEIS, MAX_COTACOES, MAX_ITENS_DFD, analiseDoProcesso, campoJustificativa,
  documentoSalvo, estadoDoProcesso, insumosPreenchidos, itensParaCotacao, justificativasDosInsumos, montarItensDfd, numeroDecimal,
} from "@/lib/fase-preparatoria";
import { VIOLACAO_UNICIDADE, erroDoBanco } from "@/lib/erro-banco";
import { campo, dataCivil, gravarControle, identificador, rejeitar } from "@/lib/planejamento-controle";

type Processo = typeof processosPreparatorios.$inferSelect;

const hojeEmBrasilia = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", dateStyle: "short" });

/** Campos repetidos do formulário (itens do DFD), com o mesmo rigor de `campo`. */
function lista(form: FormData, nome: string, max: number) {
  const valores = form.getAll(nome);
  // Linhas em branco não contam como item; a folga só barra formulário forjado.
  if (valores.length > MAX_ITENS_DFD * 2) rejeitar(`Campo inválido (${nome}).`);
  return valores.map((valor) => {
    if (typeof valor !== "string" || valor.includes("\0") || valor.length > max) rejeitar(`Campo inválido (${nome}).`);
    return valor;
  });
}

function impedir(impedimentos: planejamento.Pendencia[]) {
  const [primeiro] = impedimentos;
  if (primeiro) rejeitar(`${primeiro.mensagem} (${primeiro.fundamento})`, 409);
}

const doProcesso = (orgaoId: string, processoId: string) =>
  and(eq(processosPreparatorios.orgaoId, orgaoId), eq(processosPreparatorios.id, processoId));

async function carregar(tx: Tx, orgaoId: string, processo: Processo) {
  const cotacoes = await tx.select().from(cotacoesPreco)
    .where(and(eq(cotacoesPreco.orgaoId, orgaoId), eq(cotacoesPreco.processoId, processo.id)))
    .orderBy(asc(cotacoesPreco.criadoEm), asc(cotacoesPreco.id));
  const documentos = await tx.select().from(documentosPreparatorios)
    .where(and(eq(documentosPreparatorios.orgaoId, orgaoId), eq(documentosPreparatorios.processoId, processo.id)));
  return { cotacoes, documentos, estado: estadoDoProcesso(processo, cotacoes.length, documentos) };
}

const proximaRevisao = sql`${processosPreparatorios.revisao} + 1`;
const LICITACAO_JA_VINCULADA = "Esta licitação já está vinculada a outro processo da fase preparatória.";
const ACOES_DE_EDICAO = ["salvar_dfd", "registrar_cotacao", "remover_cotacao", "definir_metodo", "gerar_etp", "gerar_tr"];

/**
 * Refaz a análise por item com as cotações gravadas e avança a revisão do processo. Roda na transação
 * que alterou o DFD, as cotações ou o método, com a linha do processo já travada.
 */
async function analisar(tx: Tx, orgaoId: string, processo: Pick<Processo, "id" | "dfd" | "objeto">, metodo: planejamento.MetodoPreco, agora: Date) {
  const linhas = await tx.select().from(cotacoesPreco)
    .where(and(eq(cotacoesPreco.orgaoId, orgaoId), eq(cotacoesPreco.processoId, processo.id)))
    .orderBy(asc(cotacoesPreco.criadoEm), asc(cotacoesPreco.id));
  const cotacoes: planejamento.CotacaoItem[] = linhas.map((c) => ({ item: c.itemIndice, fonte: c.fonte, tipo: c.tipo, valor: Number(c.valor), data: c.data }));
  const hoje = hojeEmBrasilia.format(agora);
  const resultado = cotacoes.length ? planejamento.analisarPrecosPorItem(itensParaCotacao(processo), cotacoes, { hoje, metodo }) : null;
  const analise = resultado && {
    ...resultado,
    fundamento: FUNDAMENTO_PRECOS,
    alertas: [...resultado.alertas, ...planejamento.avisosPrazoFornecedor(resultado.itens.flatMap((i) => i.analise?.consideradas ?? []), hoje)],
  };
  await tx.update(processosPreparatorios)
    .set({ metodoPreco: metodo, analisePrecos: analise, analiseEm: agora, atualizadoEm: agora, revisao: proximaRevisao })
    .where(doProcesso(orgaoId, processo.id));
  return {
    metodo,
    cotacoes: cotacoes.length,
    valorTotal: analise?.valorTotal ?? null,
    itens: analise?.itens.map((i) => ({
      item: i.indice + 1,
      referencia: i.analise?.estimativa ?? null,
      valorTotal: i.valorTotal,
      consideradas: i.analise?.consideradas.length ?? 0,
      excluidas: i.analise?.excluidas.map((e) => ({ fonte: e.cotacao.fonte, motivo: e.motivo })) ?? [],
    })) ?? [],
  };
}

export async function POST(request: Request) {
  try {
    return await gravar(request);
  } catch (erro) {
    // Corrida entre dois vínculos à mesma licitação: o índice único parcial decide; quem perde recebe 409.
    const banco = erroDoBanco(erro);
    if (banco.codigo === VIOLACAO_UNICIDADE && banco.restricao === "processos_preparatorios_licitacao_uq") {
      return NextResponse.json({ erro: LICITACAO_JA_VINCULADA }, { status: 409 });
    }
    throw erro;
  }
}

function gravar(request: Request) {
  return gravarControle(request, async (form, tx, orgaoId, atorId, auditar) => {
    const acao = campo(form, "acao", 32, true);

    if (acao === "criar_processo") {
      const itemId = identificador(form, "itemId");
      const [item] = await tx.select({ id: itensPlano.id, objeto: itensPlano.objeto }).from(itensPlano)
        .where(and(eq(itensPlano.orgaoId, orgaoId), eq(itensPlano.id, itemId)));
      if (!item) rejeitar("Item do PCA não encontrado.", 404);
      const [novo] = await tx.insert(processosPreparatorios)
        .values({ orgaoId, itemPlanoId: item.id, objeto: item.objeto, criadoPorId: atorId })
        .onConflictDoNothing({ target: [processosPreparatorios.orgaoId, processosPreparatorios.itemPlanoId] }).returning();
      if (!novo) {
        // O item já tem processo: abre o existente, sem novo registro na trilha.
        const [existente] = await tx.select({ id: processosPreparatorios.id }).from(processosPreparatorios)
          .where(and(eq(processosPreparatorios.orgaoId, orgaoId), eq(processosPreparatorios.itemPlanoId, item.id)));
        if (!existente) rejeitar("Não foi possível iniciar a fase preparatória. Tente novamente.", 409);
        return { id: existente.id };
      }
      await auditar("criacao", "processo_preparatorio", novo.id, { itemPlanoId: item.id, objeto: item.objeto });
      return { id: novo.id };
    }

    const processoId = identificador(form, "processoId");
    // Serializa as alterações do mesmo processo: análise e documentos sempre partem do estado gravado.
    const [processo] = await tx.select().from(processosPreparatorios).where(doProcesso(orgaoId, processoId)).for("update");
    if (!processo) rejeitar("Processo não encontrado.", 404);
    const resposta = { id: processo.id };
    // Lido depois do bloqueio da linha: serve só de carimbo; a atualidade dos documentos vem da revisão.
    const agora = new Date();
    const travado = ACOES_DE_EDICAO.includes(acao) ? planejamento.edicaoBloqueadaPorVinculo(processo.licitacaoId) : null;
    if (travado) rejeitar(travado, 409);

    if (acao === "salvar_dfd") {
      const prioridade = campo(form, "prioridade", 5, true);
      if (prioridade !== "alta" && prioridade !== "media" && prioridade !== "baixa") rejeitar("Prioridade inválida.");
      const descricoes = lista(form, "itemDescricao", 600);
      const quantidades = lista(form, "itemQuantidade", 16);
      const unidades = lista(form, "itemUnidade", 40);
      const valores = lista(form, "itemValor", 16);
      if ([quantidades, unidades, valores].some((l) => l.length !== descricoes.length)) rejeitar("Itens do DFD inválidos.");
      const itens = montarItensDfd(descricoes.map((descricao, i) => ({
        descricao, quantidade: quantidades[i] ?? "", unidade: unidades[i] ?? "", valor: valores[i] ?? "",
      })));
      if ("erro" in itens) rejeitar(itens.erro);
      const dfd: DfdPreparatorio = {
        unidadeRequisitante: campo(form, "unidadeRequisitante", 160),
        responsavel: campo(form, "responsavel", 160),
        descricaoNecessidade: campo(form, "descricaoNecessidade", 4000),
        justificativa: campo(form, "justificativa", 4000),
        itens: itens.itens,
        dataPrevista: dataCivil(form, "dataPrevista") ?? "",
        prioridade,
      };
      const registradas = await tx.select({ item: cotacoesPreco.itemIndice }).from(cotacoesPreco)
        .where(and(eq(cotacoesPreco.orgaoId, orgaoId), eq(cotacoesPreco.processoId, processo.id)));
      const [semItem] = planejamento.cotacoesSemItem(registradas.map((c) => c.item), dfd.itens.length);
      if (semItem !== undefined) rejeitar(`Há cotação registrada para o item ${semItem + 1}, que deixaria de existir. Remova as cotações desse item antes de reduzir a lista.`, 409);
      await tx.update(processosPreparatorios).set({ dfd, dfdSalvoEm: agora }).where(doProcesso(orgaoId, processo.id));
      // As quantidades entram no valor total: a análise é refeita (e a revisão avança) a cada DFD salvo.
      const analise = await analisar(tx, orgaoId, { ...processo, dfd }, processo.metodoPreco, agora);
      const pendencias = planejamento.validarDfd({ ...dfd, id: processo.id, itemPcaId: processo.itemPlanoId, vinculadoPca: true });
      await auditar("alteracao", "processo_preparatorio", processo.id, {
        etapa: "dfd", dfd, pendenciasBloqueantes: planejamento.bloqueantes(pendencias).map((p) => p.campo), analise,
      });
      return resposta;
    }

    if (acao === "registrar_cotacao") {
      const lida = planejamento.validarCotacao({
        fonte: campo(form, "fonte", 200, true),
        tipo: campo(form, "tipo", 32, true),
        valor: numeroDecimal(campo(form, "valor", 16, true), 2) ?? Number.NaN,
        data: dataCivil(form, "data", true) ?? "",
      }, hojeEmBrasilia.format(agora));
      if ("erro" in lida) rejeitar(lida.erro);
      const indice = campo(form, "itemIndice", 3) || "0";
      const itemIndice = /^\d{1,3}$/.test(indice) ? Number(indice) : Number.NaN;
      const itemInvalido = planejamento.validarItemCotacao(itemIndice, processo.dfd?.itens.length ?? 0);
      if (itemInvalido) rejeitar(itemInvalido);
      const existentes = await tx.select({ id: cotacoesPreco.id }).from(cotacoesPreco)
        .where(and(eq(cotacoesPreco.orgaoId, orgaoId), eq(cotacoesPreco.processoId, processo.id)));
      if (existentes.length >= MAX_COTACOES) rejeitar(`O processo aceita até ${MAX_COTACOES} cotações.`, 409);
      const { valor, ...dados } = lida.cotacao;
      const [cotacao] = await tx.insert(cotacoesPreco)
        .values({ orgaoId, processoId: processo.id, itemIndice, ...dados, valor: valor.toFixed(2), registradoPorId: atorId }).returning();
      await auditar("criacao", "cotacao_preco", cotacao!.id, { processoId: processo.id, item: itemIndice + 1, ...lida.cotacao });
      const analise = await analisar(tx, orgaoId, processo, processo.metodoPreco, agora);
      await auditar("alteracao", "processo_preparatorio", processo.id, { etapa: "precos", analise });
      return resposta;
    }

    if (acao === "remover_cotacao") {
      const cotacaoId = identificador(form, "cotacaoId");
      const [removida] = await tx.delete(cotacoesPreco)
        .where(and(eq(cotacoesPreco.orgaoId, orgaoId), eq(cotacoesPreco.processoId, processo.id), eq(cotacoesPreco.id, cotacaoId)))
        .returning();
      if (!removida) rejeitar("Cotação não encontrada.", 404);
      await auditar("exclusao", "cotacao_preco", removida.id, {
        processoId: processo.id, item: removida.itemIndice + 1, fonte: removida.fonte, tipo: removida.tipo, valor: Number(removida.valor), data: removida.data,
      });
      const analise = await analisar(tx, orgaoId, processo, processo.metodoPreco, agora);
      await auditar("alteracao", "processo_preparatorio", processo.id, { etapa: "precos", analise });
      return resposta;
    }

    if (acao === "definir_metodo") {
      const metodo = planejamento.METODOS_PRECO.find((m) => m === campo(form, "metodo", 8, true));
      if (!metodo) rejeitar("Método de cálculo inválido.");
      const analise = await analisar(tx, orgaoId, processo, metodo, agora);
      await auditar("alteracao", "processo_preparatorio", processo.id, { etapa: "precos", analise });
      return resposta;
    }

    const { documentos, estado } = await carregar(tx, orgaoId, processo);

    if (acao === "gerar_etp" || acao === "gerar_tr") {
      const tipo = acao === "gerar_etp" ? "etp" : "tr";
      impedir(tipo === "etp" ? planejamento.impedimentosEtp(estado) : planejamento.impedimentosTr(estado));
      const campos = tipo === "etp" ? CAMPOS_ETP : CAMPOS_TR;
      // Prazo e prorrogação integram a definição do objeto do TR: sem eles o texto sairia com lacuna.
      const exigido = (nome: string) => tipo === "tr" && (nome === "prazoVigencia" || nome === "prorrogacao");
      const textos = insumosPreenchidos(Object.fromEntries(campos.map((c) => [c.nome, campo(form, c.nome, 6000, exigido(c.nome))])));
      // Art. 18, §2º: a justificativa só vale (e só é gravada) para o inciso que ficou sem texto.
      const justificativas = tipo === "etp"
        ? insumosPreenchidos(Object.fromEntries(CAMPOS_ETP
          .filter((c) => INCISOS_JUSTIFICAVEIS.includes(c.inciso) && !textos[c.nome])
          .map((c) => [campoJustificativa(c.inciso), campo(form, campoJustificativa(c.inciso), 2000)])))
        : {};
      const insumos = { ...textos, ...justificativas };
      const precosPorItem = analiseDoProcesso(processo) ?? undefined;
      const etp = documentos.find((d) => d.tipo === "etp");
      const doc = tipo === "etp"
        ? planejamento.gerarEtpDaFase(estado.dfd!, { ...textos, justificativas: justificativasDosInsumos(justificativas), ...(precosPorItem && { precosPorItem }) })
        : planejamento.gerarTr(documentoSalvo(etp!), { ...textos, ...(precosPorItem && { precosPorItem }) });
      const status = planejamento.statusDocumento(doc);
      const versao = (documentos.find((d) => d.tipo === tipo)?.versao ?? 0) + 1;
      // Gerar o ETP é uma mudança do processo: a revisão avança e o TR anterior deixa de ser atual.
      // O TR não muda a revisão; ele registra a que encontrou.
      const [atualizado] = await tx.update(processosPreparatorios)
        .set({ atualizadoEm: agora, ...(tipo === "etp" && { revisao: proximaRevisao }) })
        .where(doProcesso(orgaoId, processo.id)).returning({ revisao: processosPreparatorios.revisao });
      const revisaoProcesso = atualizado!.revisao;
      const dados = {
        versao, titulo: doc.titulo, aviso: doc.aviso, secoes: doc.secoes, pendencias: doc.pendencias,
        insumos, status, revisaoProcesso, geradoPorId: atorId, geradoEm: agora,
      };
      const [salvo] = await tx.insert(documentosPreparatorios)
        .values({ orgaoId, processoId: processo.id, tipo, ...dados })
        .onConflictDoUpdate({
          target: [documentosPreparatorios.orgaoId, documentosPreparatorios.processoId, documentosPreparatorios.tipo],
          set: dados,
        }).returning({ id: documentosPreparatorios.id });
      await auditar(versao === 1 ? "criacao" : "alteracao", "documento_preparatorio", salvo!.id, {
        processoId: processo.id, tipo, versao, status, revisaoProcesso, insumos,
        secoesPendentes: doc.secoes.filter((s) => s.pendente).map((s) => s.id),
        pendenciasBloqueantes: planejamento.bloqueantes(doc.pendencias).map((p) => p.campo),
      });
      return resposta;
    }

    if (acao === "vincular_licitacao") {
      impedir(planejamento.impedimentosVinculo(estado));
      const licitacaoId = identificador(form, "licitacaoId");
      const [alvo] = await tx.select({ id: licitacao.id, numero: licitacao.numero }).from(licitacao)
        .where(and(eq(licitacao.organizacaoId, orgaoId), eq(licitacao.id, licitacaoId)));
      if (!alvo) rejeitar("Licitação não encontrada.", 404);
      const [outro] = await tx.select({ id: processosPreparatorios.id }).from(processosPreparatorios)
        .where(and(eq(processosPreparatorios.orgaoId, orgaoId), eq(processosPreparatorios.licitacaoId, alvo.id), ne(processosPreparatorios.id, processo.id)));
      const recusa = planejamento.recusaDoVinculo({
        processo: processo.id, licitacaoAtual: processo.licitacaoId, licitacaoAlvo: alvo.id, processoQueJaUsa: outro?.id ?? null,
      });
      if (recusa) rejeitar(recusa, 409);
      if (processo.licitacaoId === alvo.id) return resposta;
      if (await contratoDaLicitacao(tx, orgaoId, alvo.id)) rejeitar("Esta licitação já gerou um contrato e não pode mais ser vinculada a um processo.", 409);
      await tx.update(processosPreparatorios).set({ licitacaoId: alvo.id, atualizadoEm: agora }).where(doProcesso(orgaoId, processo.id));
      await auditar("alteracao", "processo_preparatorio", processo.id, {
        etapa: "licitacao", acao: "vincular_licitacao", licitacaoId: alvo.id, licitacaoNumero: alvo.numero,
      });
      return resposta;
    }

    if (acao === "desvincular_licitacao") {
      if (!processo.licitacaoId) rejeitar("O processo não está vinculado a nenhuma licitação.", 409);
      // Depois do contrato, o vínculo é o registro de origem dele: desfazê-lo reabriria o TR que o instruiu.
      if (await contratoDaLicitacao(tx, orgaoId, processo.licitacaoId!)) rejeitar("A licitação deste processo já gerou um contrato: o vínculo não pode mais ser desfeito.", 409);
      await tx.update(processosPreparatorios).set({ licitacaoId: null, atualizadoEm: agora }).where(doProcesso(orgaoId, processo.id));
      await auditar("alteracao", "processo_preparatorio", processo.id, {
        etapa: "licitacao", acao: "desvincular_licitacao", licitacaoAnteriorId: processo.licitacaoId,
      });
      return resposta;
    }

    rejeitar("Ação inválida.");
  });
}

/**
 * Contrato já gerado pela licitação. Trava a linha da licitação, a mesma que a geração do contrato
 * trava: vínculo e geração nunca se cruzam, um espera o outro terminar.
 */
async function contratoDaLicitacao(tx: Tx, orgaoId: string, licitacaoId: string): Promise<boolean> {
  await tx.select({ id: licitacao.id }).from(licitacao).where(and(eq(licitacao.organizacaoId, orgaoId), eq(licitacao.id, licitacaoId))).for("update");
  const [gerado] = await tx.select({ id: contrato.id }).from(contrato)
    .where(and(eq(contrato.organizacaoId, orgaoId), eq(contrato.licitacaoId, licitacaoId)));
  return !!gerado;
}
