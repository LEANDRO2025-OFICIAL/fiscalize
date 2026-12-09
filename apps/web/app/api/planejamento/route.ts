import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { avaliacoesRisco, exercicios, itensPlano, organizacao, planosContratacao, relatoriosRisco } from "@contratacao/db/schema";
import { planejamento } from "@contratacao/domain";
import { consultarItensPcaPncp, ErroPcaPncp } from "@/lib/pca-pncp";
import { campo, dataCivil, gravarControle, identificador, rejeitar } from "@/lib/planejamento-controle";

function decimal(form: FormData, nome: string, inteiros: number, casas: number) {
  const valor = campo(form, nome, 16).replace(",", ".");
  const fracao = casas ? `(?:\\.\\d{1,${casas}})?` : "";
  if (valor && !new RegExp(`^\\d{1,${inteiros}}${fracao}$`).test(valor)) {
    rejeitar(`Informe um número não negativo válido (${nome}).`);
  }
  return valor || null;
}

function fator(form: FormData, nome: string) {
  return Number(decimal(form, nome, 1, 4) ?? NaN);
}

const hojeEmBrasilia = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
});

async function prepararImportacao(form: FormData, orgaoId: string) {
  if (campo(form, "acao", 32, true) !== "importar_pca_pncp") return;
  const exercicioId = identificador(form, "exercicioId");
  const dados = await comOrganizacao(orgaoId, async (tx) => {
    const [exercicio] = await tx.select({ ano: exercicios.ano, status: exercicios.status, cnpj: organizacao.cnpj })
      .from(exercicios)
      .innerJoin(organizacao, eq(organizacao.id, exercicios.orgaoId))
      .where(and(eq(exercicios.orgaoId, orgaoId), eq(exercicios.id, exercicioId)));
    if (!exercicio) rejeitar("Exercício não encontrado.", 404);
    if (exercicio.status !== "aberto") rejeitar("O exercício está fechado.", 409);
    return exercicio;
  });

  // A consulta externa termina antes de abrir a transação de escrita.
  try {
    const itens = await consultarItensPcaPncp(dados.cnpj, dados.ano);
    return { ...dados, itens };
  } catch (erro) {
    if (erro instanceof ErroPcaPncp) rejeitar(erro.message, erro.status);
    throw erro;
  }
}

export async function POST(request: Request) {
  return gravarControle(request, async (form, tx, orgaoId, atorId, auditar, importacao) => {
    const acao = campo(form, "acao", 32, true);
    if (acao === "abrir_exercicio") {
      const anoInformado = campo(form, "ano", 4, true);
      const ano = Number(anoInformado);
      if (!/^\d{1,4}$/.test(anoInformado) || ano < 1) rejeitar("Informe um ano válido.");
      const [exercicio] = await tx.insert(exercicios).values({ orgaoId, ano })
        .onConflictDoNothing({ target: [exercicios.orgaoId, exercicios.ano] }).returning();
      if (!exercicio) rejeitar("Já existe um exercício para esse ano.", 409);
      await auditar("criacao", "exercicio", exercicio.id, { ano, status: exercicio.status });
      return { id: exercicio.id };
    }

    const exercicioId = identificador(form, "exercicioId");
    // Serializa fechamento, alterações do PCA e emissão de relatórios do mesmo exercício.
    const [exercicio] = await tx.select().from(exercicios)
      .where(and(eq(exercicios.orgaoId, orgaoId), eq(exercicios.id, exercicioId))).for("update");
    if (!exercicio) rejeitar("Exercício não encontrado.", 404);

    if (acao === "emitir_relatorio") {
      const [plano] = await tx.select().from(planosContratacao)
        .where(and(eq(planosContratacao.orgaoId, orgaoId), eq(planosContratacao.exercicioId, exercicioId)))
        .orderBy(desc(planosContratacao.versao)).limit(1);
      if (!plano) rejeitar("Cadastre um PCA antes de emitir o relatório.", 409);
      const itens = await tx.select().from(itensPlano)
        .where(and(eq(itensPlano.orgaoId, orgaoId), eq(itensPlano.planoId, plano.id)))
        .orderBy(asc(itensPlano.objeto), asc(itensPlano.id));
      if (!itens.length) rejeitar("Inclua itens no PCA antes de emitir o relatório.", 409);
      const matriz = itens.map((item) => {
        if (!item.fatoresRisco || !item.classeRisco) rejeitar("Classifique todos os itens antes de emitir o relatório.", 409);
        return { id: item.id, objeto: item.objeto, planoVersao: plano.versao, ...planejamento.calcularRisco(item.fatoresRisco) };
      });
      const [anterior] = await tx.select({ versao: relatoriosRisco.versao }).from(relatoriosRisco)
        .where(and(eq(relatoriosRisco.orgaoId, orgaoId), eq(relatoriosRisco.exercicioId, exercicioId)))
        .orderBy(desc(relatoriosRisco.versao)).limit(1);
      const versao = (anterior?.versao ?? 0) + 1;
      const parecer = campo(form, "parecer", 4000) || null;
      const [relatorio] = await tx.insert(relatoriosRisco)
        .values({ orgaoId, exercicioId, versao, itens: matriz, parecer, responsavelId: atorId }).returning();
      await auditar("criacao", "relatorio_risco", relatorio!.id, { exercicioId, versao, planoId: plano.id, itens: matriz.length, parecer });
      return { id: relatorio!.id };
    }

    if (exercicio.status !== "aberto") rejeitar("O exercício está fechado.", 409);

    if (acao === "fechar_exercicio") {
      const dataFechamento = new Date();
      await tx.update(exercicios).set({ status: "fechado", dataFechamento }).where(and(eq(exercicios.orgaoId, orgaoId), eq(exercicios.id, exercicioId)));
      await auditar("alteracao", "exercicio", exercicioId, { status: "fechado", dataFechamento: dataFechamento.toISOString() });
      return { id: exercicioId };
    }

    if (acao === "criar_plano" || importacao) {
      if (importacao) {
        const [orgao] = await tx.select({ cnpj: organizacao.cnpj }).from(organizacao)
          .where(eq(organizacao.id, orgaoId));
        if (orgao?.cnpj !== importacao.cnpj || exercicio.ano !== importacao.ano) {
          rejeitar("Os dados do órgão ou do exercício mudaram. Tente importar novamente.", 409);
        }
      }
      const origem = importacao ? "importacao_pca" : "manual";
      const status = importacao ? "classificado" : "em_elaboracao";
      const [anterior] = await tx.select({ versao: planosContratacao.versao }).from(planosContratacao)
        .where(and(eq(planosContratacao.orgaoId, orgaoId), eq(planosContratacao.exercicioId, exercicioId)))
        .orderBy(desc(planosContratacao.versao)).limit(1);
      const versao = (anterior?.versao ?? 0) + 1;
      const [plano] = await tx.insert(planosContratacao)
        .values({ orgaoId, exercicioId, versao, origem, status }).returning({ id: planosContratacao.id });
      const planoId = plano!.id;

      if (importacao) {
        const dataCalculo = new Date();
        const hoje = hojeEmBrasilia.format(dataCalculo);
        const dados = importacao.itens.map((item) => {
          const fatoresRisco = planejamento.fatoresRiscoPcaPncp(item, hoje);
          const { classe } = planejamento.calcularRisco(fatoresRisco);
          return { ...item, orgaoId, planoId, dataCalculo, responsavelId: atorId, fatoresRisco, classeRisco: classe };
        });
        for (let inicio = 0; inicio < dados.length; inicio += 500) {
          const gravados = await tx.insert(itensPlano).values(dados.slice(inicio, inicio + 500)).returning({
            id: itensPlano.id, fatores: itensPlano.fatoresRisco, classe: itensPlano.classeRisco,
          });
          await tx.insert(avaliacoesRisco).values(gravados.map(({ id, fatores, classe }) => ({
            orgaoId, itemPlanoId: id, fatores: fatores!, classe: classe!, metodo: "automatico" as const,
            calculadoEm: dataCalculo, responsavelId: atorId,
          })));
        }
      }
      await auditar("criacao", "plano_contratacao", planoId, {
        exercicioId, versao, origem, ...(importacao && { status, itens: importacao.itens.length }),
      });
      return { id: planoId };
    }

    const planoId = identificador(form, "planoId");
    const [plano] = await tx.select().from(planosContratacao)
      .where(and(eq(planosContratacao.orgaoId, orgaoId), eq(planosContratacao.exercicioId, exercicioId), eq(planosContratacao.id, planoId)));
    if (!plano) rejeitar("PCA não encontrado.", 404);
    if (plano.status === "aprovado") rejeitar("O PCA já foi aprovado.", 409);

    if (acao === "aprovar_plano") {
      if (plano.status !== "classificado") rejeitar("Classifique o PCA antes de aprová-lo.", 409);
      await tx.update(planosContratacao).set({ status: "aprovado" }).where(and(eq(planosContratacao.orgaoId, orgaoId), eq(planosContratacao.id, planoId)));
      await auditar("alteracao", "plano_contratacao", planoId, { status: "aprovado" });
      return { id: planoId };
    }

    if (acao !== "incluir_item" && acao !== "reavaliar_item") rejeitar("Ação inválida.");

    const itemId = acao === "reavaliar_item" ? identificador(form, "itemId") : null;
    const [item] = itemId ? await tx.select().from(itensPlano)
      .where(and(eq(itensPlano.orgaoId, orgaoId), eq(itensPlano.planoId, planoId), eq(itensPlano.id, itemId))) : [];
    if (itemId && !item) rejeitar("Item do PCA não encontrado.", 404);
    const valorEstimado = item ? item.valorEstimado : decimal(form, "valorEstimado", 13, 2);
    const criticidadeInformada = campo(form, "criticidade", 6);
    const dias = decimal(form, "folgaDias", 4, 0);
    const fatores = {
      criticidade: !criticidadeInformada && valorEstimado !== null
        ? planejamento.valorParaCriticidade(Number(valorEstimado)) : fator(form, "criticidade"),
      dependencia: fator(form, "dependencia"),
      historico: fator(form, "historico"),
      folga: dias !== null ? planejamento.folgaParaEscala(Number(dias)) : fator(form, "folga"),
    };
    for (const [nome, valor] of Object.entries(fatores)) {
      if (!Number.isFinite(valor) || valor < 1 || valor > 5) rejeitar(`Fator ${nome} deve estar entre 1 e 5`);
    }
    const resultado = planejamento.calcularRisco(fatores);
    const dataCalculo = new Date();
    const risco = { classeRisco: resultado.classe, fatoresRisco: fatores, dataCalculo, responsavelId: atorId };
    let id: string;
    if (item) {
      id = item.id;
      await tx.update(itensPlano).set(risco).where(and(eq(itensPlano.orgaoId, orgaoId), eq(itensPlano.id, id)));
      await auditar("alteracao", "item_plano", id, { planoId, ...resultado });
    } else {
      const dados = {
        objeto: campo(form, "objeto", 600, true),
        quantidade: decimal(form, "quantidade", 11, 4),
        valorEstimado,
        unidadeResponsavel: campo(form, "unidadeResponsavel", 160) || null,
        prazo: dataCivil(form, "prazo"),
        dotacao: campo(form, "dotacao", 160) || null,
      };
      const [novo] = await tx.insert(itensPlano).values({ orgaoId, planoId, ...dados, ...risco }).returning();
      id = novo!.id;
      await auditar("criacao", "item_plano", id, { planoId, ...dados, ...resultado });
    }
    const metodo = !criticidadeInformada || dias !== null ? "hibrido" : "manual";
    const [avaliacao] = await tx.insert(avaliacoesRisco)
      .values({ orgaoId, itemPlanoId: id, classe: resultado.classe, fatores, metodo, calculadoEm: dataCalculo, responsavelId: atorId }).returning();
    await auditar("criacao", "avaliacao_risco", avaliacao!.id, { itemPlanoId: id, metodo, ...resultado });

    if (plano.status === "em_elaboracao") {
      const [pendente] = await tx.select({ id: itensPlano.id }).from(itensPlano)
        .where(and(eq(itensPlano.orgaoId, orgaoId), eq(itensPlano.planoId, planoId), isNull(itensPlano.classeRisco))).limit(1);
      if (!pendente) {
        await tx.update(planosContratacao).set({ status: "classificado" }).where(and(eq(planosContratacao.orgaoId, orgaoId), eq(planosContratacao.id, planoId)));
        await auditar("alteracao", "plano_contratacao", planoId, { status: "classificado" });
      }
    }
    return { id };
  }, prepararImportacao);
}
