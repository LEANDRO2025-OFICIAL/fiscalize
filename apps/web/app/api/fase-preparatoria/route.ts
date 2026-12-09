import { and, asc, eq } from "drizzle-orm";
import type { Tx } from "@contratacao/db/client";
import {
  cotacoesPreco, documentosPreparatorios, itensPlano, licitacao, processosPreparatorios,
  type DfdPreparatorio,
} from "@contratacao/db/schema";
import { planejamento } from "@contratacao/domain";
import {
  CAMPOS_ETP, CAMPOS_TR, FUNDAMENTO_PRECOS, MAX_COTACOES, MAX_ITENS_DFD, documentoSalvo, estadoDoProcesso, insumosPreenchidos,
  montarItensDfd, numeroDecimal,
} from "@/lib/fase-preparatoria";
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

/** Refaz a análise com as cotações gravadas. Roda na transação que alterou as cotações ou o método. */
async function analisar(tx: Tx, orgaoId: string, processoId: string, metodo: planejamento.MetodoPreco, agora: Date) {
  const linhas = await tx.select().from(cotacoesPreco)
    .where(and(eq(cotacoesPreco.orgaoId, orgaoId), eq(cotacoesPreco.processoId, processoId)))
    .orderBy(asc(cotacoesPreco.criadoEm), asc(cotacoesPreco.id));
  const cotacoes: planejamento.Cotacao[] = linhas.map((c) => ({ fonte: c.fonte, tipo: c.tipo, valor: Number(c.valor), data: c.data }));
  const hoje = hojeEmBrasilia.format(agora);
  const resultado = cotacoes.length ? planejamento.analisarPrecos(cotacoes, { hoje, metodo }) : null;
  const analise = resultado && { ...resultado, fundamento: FUNDAMENTO_PRECOS, alertas: [...resultado.alertas, ...planejamento.avisosPrazoFornecedor(resultado.consideradas, hoje)] };
  await tx.update(processosPreparatorios)
    .set({ metodoPreco: metodo, analisePrecos: analise, analiseEm: agora, atualizadoEm: agora })
    .where(doProcesso(orgaoId, processoId));
  return {
    metodo,
    cotacoes: cotacoes.length,
    estimativa: analise?.estimativa ?? null,
    consideradas: analise?.consideradas.length ?? 0,
    excluidas: analise?.excluidas.map((e) => ({ fonte: e.cotacao.fonte, motivo: e.motivo })) ?? [],
  };
}

export async function POST(request: Request) {
  return gravarControle(request, async (form, tx, orgaoId, atorId, auditar) => {
    const acao = campo(form, "acao", 32, true);
    const agora = new Date();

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
      await tx.update(processosPreparatorios).set({ dfd, dfdSalvoEm: agora, atualizadoEm: agora }).where(doProcesso(orgaoId, processo.id));
      const pendencias = planejamento.validarDfd({ ...dfd, id: processo.id, itemPcaId: processo.itemPlanoId, vinculadoPca: true });
      await auditar("alteracao", "processo_preparatorio", processo.id, {
        etapa: "dfd", dfd, pendenciasBloqueantes: planejamento.bloqueantes(pendencias).map((p) => p.campo),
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
      const existentes = await tx.select({ id: cotacoesPreco.id }).from(cotacoesPreco)
        .where(and(eq(cotacoesPreco.orgaoId, orgaoId), eq(cotacoesPreco.processoId, processo.id)));
      if (existentes.length >= MAX_COTACOES) rejeitar(`O processo aceita até ${MAX_COTACOES} cotações.`, 409);
      const { valor, ...dados } = lida.cotacao;
      const [cotacao] = await tx.insert(cotacoesPreco)
        .values({ orgaoId, processoId: processo.id, ...dados, valor: valor.toFixed(2), registradoPorId: atorId }).returning();
      await auditar("criacao", "cotacao_preco", cotacao!.id, { processoId: processo.id, ...lida.cotacao });
      const analise = await analisar(tx, orgaoId, processo.id, processo.metodoPreco, agora);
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
        processoId: processo.id, fonte: removida.fonte, tipo: removida.tipo, valor: Number(removida.valor), data: removida.data,
      });
      const analise = await analisar(tx, orgaoId, processo.id, processo.metodoPreco, agora);
      await auditar("alteracao", "processo_preparatorio", processo.id, { etapa: "precos", analise });
      return resposta;
    }

    if (acao === "definir_metodo") {
      const metodo = planejamento.METODOS_PRECO.find((m) => m === campo(form, "metodo", 8, true));
      if (!metodo) rejeitar("Método de cálculo inválido.");
      const analise = await analisar(tx, orgaoId, processo.id, metodo, agora);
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
      const insumos = insumosPreenchidos(Object.fromEntries(campos.map((c) => [c.nome, campo(form, c.nome, 6000, exigido(c.nome))])));
      const precos = processo.analisePrecos ?? undefined;
      const etp = documentos.find((d) => d.tipo === "etp");
      const doc = tipo === "etp"
        ? planejamento.gerarEtp(estado.dfd!, { ...insumos, ...(precos && { precos }) })
        : planejamento.gerarTr(documentoSalvo(etp!), { ...insumos, ...(precos && { precos }) });
      const status = planejamento.statusDocumento(doc);
      const versao = (documentos.find((d) => d.tipo === tipo)?.versao ?? 0) + 1;
      const dados = {
        versao, titulo: doc.titulo, aviso: doc.aviso, secoes: doc.secoes, pendencias: doc.pendencias,
        insumos, status, geradoPorId: atorId, geradoEm: agora,
      };
      const [salvo] = await tx.insert(documentosPreparatorios)
        .values({ orgaoId, processoId: processo.id, tipo, ...dados })
        .onConflictDoUpdate({
          target: [documentosPreparatorios.orgaoId, documentosPreparatorios.processoId, documentosPreparatorios.tipo],
          set: dados,
        }).returning({ id: documentosPreparatorios.id });
      await tx.update(processosPreparatorios).set({ atualizadoEm: agora }).where(doProcesso(orgaoId, processo.id));
      await auditar(versao === 1 ? "criacao" : "alteracao", "documento_preparatorio", salvo!.id, {
        processoId: processo.id, tipo, versao, status, insumos,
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
      await tx.update(processosPreparatorios).set({ licitacaoId: alvo.id, atualizadoEm: agora }).where(doProcesso(orgaoId, processo.id));
      await auditar("alteracao", "processo_preparatorio", processo.id, {
        licitacaoId: alvo.id, licitacaoNumero: alvo.numero, licitacaoAnteriorId: processo.licitacaoId,
      });
      return resposta;
    }

    rejeitar("Ação inválida.");
  });
}
