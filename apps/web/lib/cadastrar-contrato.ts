import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { registrarEvento } from "@contratacao/db/auditoria";
import { contrato, itemContratado, obrigacao } from "@contratacao/db/schema";
import { LICITACAO_JA_TEM_CONTRATO, PODE_GERAR_CONTRATO, divergenciasDoVencedor } from "@/lib/contrato-da-licitacao";
import { VIOLACAO_UNICIDADE, erroDoBanco } from "@/lib/erro-banco";
import { validarNatureza } from "@/lib/natureza-contrato";
import { carregarOrigemDoContrato } from "@/lib/origem-contrato";
import { uuidValido } from "@/lib/planejamento-controle";
import type { Sessao } from "@/lib/sessao";
import { hojeISO, inferirNaturezaPncp, reajuste } from "@contratacao/domain";
import { consultarContratoPncp, ErroContratosPncp } from "@/lib/pncp-contratos";

const PODE_CRIAR = ["administrador", "controlador", "fiscal"];
const DATA = /^\d{4}-\d{2}-\d{2}$/;

export async function cadastrarContrato(sessao: Sessao, entrada: Record<string, unknown> | null) {
  if (!PODE_CRIAR.includes(sessao.papel)) return NextResponse.json({ erro: "Sem permissão para cadastrar contratos." }, { status: 403 });

  const natureza = validarNatureza(entrada);
  if (!natureza.ok) return NextResponse.json({ erro: natureza.erro }, { status: 422 });

  const dataBaseOrcamento = entrada?.dataBaseOrcamento === "" ? null : entrada?.dataBaseOrcamento ?? null;
  if (dataBaseOrcamento !== null && (typeof dataBaseOrcamento !== "string" || !reajuste.dataBaseValida(dataBaseOrcamento)
    || dataBaseOrcamento < "0001-01-01" || dataBaseOrcamento > hojeISO())) {
    return NextResponse.json({ erro: "Informe uma data-base do orçamento válida, até hoje." }, { status: 422 });
  }

  try {
    if (entrada?.importarPncp === true && entrada.licitacaoId) {
      return NextResponse.json({ erro: "O contrato importado do PNCP não é gerado a partir da licitação." }, { status: 422 });
    }
    const publicado = entrada?.importarPncp === true ? await consultarContratoPncp(entrada.pncp) : null;
    const b: Record<string, unknown> | null = publicado ? { ...publicado, categoria: entrada?.categoria ?? publicado.categoria } : entrada;

    const inferida = publicado && inferirNaturezaPncp(publicado.dadosNatureza);
    // Qualquer valor enviado explicitamente, inclusive false ou não informado, tem precedência.
    const continuoInferido = !!inferida && !Object.hasOwn(entrada ?? {}, "continuo") && inferida.continuo !== null;
    const reformaInferida = !!inferida && !Object.hasOwn(entrada ?? {}, "reforma") && inferida.reformaEdificioEquipamento;
    const continuo = continuoInferido ? inferida.continuo : natureza.continuo;
    const reforma = reformaInferida ? inferida.reformaEdificioEquipamento : natureza.reforma;

    return await comOrganizacao(sessao.organizacaoId, async (db) => {
      const txt = (k: string, max: number) => String(b?.[k] ?? "").trim().slice(0, max);
      const numero = txt("numero", 40), objeto = txt("objeto", 600), fornecedorNome = txt("fornecedorNome", 200);
      const cnpj = txt("fornecedorCnpj", 30).replace(/\D/g, "");
      const categoria = txt("categoria", 20), assinatura = txt("dataAssinatura", 10), fim = txt("dataFim", 10);
      const valor = Number(b?.valorGlobal);
      const pncp = txt("pncp", 60) || null;
      const endereco = txt("enderecoObra", 300) || null;
      // Contrato gerado a partir de uma licitação homologada (elo Contratação → Fiscalização).
      const licitacaoId = txt("licitacaoId", 40) || null;
      if (licitacaoId && !PODE_GERAR_CONTRATO.includes(sessao.papel)) return NextResponse.json({ erro: "Sem permissão para gerar o contrato da licitação." }, { status: 403 });
      if (licitacaoId && !uuidValido(licitacaoId)) return NextResponse.json({ erro: "Licitação inválida." }, { status: 422 });
      if (licitacaoId && pncp) return NextResponse.json({ erro: "O contrato importado do PNCP não é gerado a partir da licitação." }, { status: 422 });

      if (!numero || !objeto || !fornecedorNome) return NextResponse.json({ erro: "Preencha número, objeto e fornecedor." }, { status: 422 });
      if (cnpj.length !== 14 && cnpj.length !== 11) return NextResponse.json({ erro: "CNPJ/CPF do fornecedor inválido." }, { status: 422 });
      if (!["engenharia", "servico", "bens"].includes(categoria)) return NextResponse.json({ erro: "Natureza inválida." }, { status: 422 });
      if (!(valor > 0) || valor > 1e12) return NextResponse.json({ erro: "Valor global inválido." }, { status: 422 });
      if (!DATA.test(assinatura) || !DATA.test(fim) || fim < assinatura) return NextResponse.json({ erro: "Datas inválidas: o fim da vigência não pode ser anterior à assinatura." }, { status: 422 });

      const org = sessao.organizacaoId;
      // A linha da licitação fica travada até o fim da transação: duas gerações simultâneas passam uma de
      // cada vez, e a segunda encontra o contrato da primeira. Vínculo e obrigações vêm do que está gravado
      // na licitação e no TR, nunca do corpo da requisição.
      const origem = licitacaoId ? await carregarOrigemDoContrato(db, org, licitacaoId, { travar: true }) : null;
      if (licitacaoId && !origem) return NextResponse.json({ erro: "Licitação não encontrada." }, { status: 404 });
      if (origem?.recusa) return NextResponse.json({ erro: origem.recusa, ...(origem.contratoExistente && { id: origem.contratoExistente.id }) }, { status: 409 });

      const [dup] = await db.select({ id: contrato.id }).from(contrato).where(and(eq(contrato.organizacaoId, org), eq(contrato.numero, numero)));
      if (dup) return NextResponse.json({ erro: `Já existe o contrato ${numero}.`, id: dup.id }, { status: 409 });
      if (pncp) {
        const [j] = await db.select({ id: contrato.id }).from(contrato).where(and(eq(contrato.organizacaoId, org), eq(contrato.pncpNumeroControle, pncp)));
        if (j) return NextResponse.json({ erro: "Este contrato do PNCP já foi importado.", id: j.id }, { status: 409 });
      }

      const [c] = await db.insert(contrato).values({
        organizacaoId: org, numero, objeto, categoria, fornecedorNome, fornecedorCnpj: cnpj, valorGlobal: valor.toFixed(2),
        dataAssinatura: assinatura, dataFim: fim, dataBaseOrcamento, pncpNumeroControle: pncp, enderecoObra: categoria === "engenharia" ? endereco : null,
        continuo, reformaEdificioEquipamento: reforma,
        fiscalId: sessao.papel === "fiscal" ? sessao.usuarioId : null,
        licitacaoId: origem?.licitacao.id ?? null, processoPreparatorioId: origem?.processo?.id ?? null,
      }).returning({ id: contrato.id });

      // Item único inicial; os itens detalhados da planilha são cadastrados depois.
      await db.insert(itemContratado).values({ organizacaoId: org, contratoId: c!.id, descricao: objeto.slice(0, 200), unidadeMedida: "vb", quantidadeTotal: "1", valorUnitario: valor.toFixed(2), ordem: 1 });
      if (!origem) {
        await registrarEvento({
          organizacaoId: org, tipo: "criacao", entidade: "contrato", entidadeId: c!.id, atorId: sessao.usuarioId,
          payload: {
            numero, valor, dataBaseOrcamento, origem: pncp ? "pncp" : "manual", pncp, continuo, reformaEdificioEquipamento: reforma,
            ...(inferida && { naturezaPncp: { continuoInferido, reformaInferida, motivo: inferida.motivo } }),
          },
        }, db);
        return NextResponse.json({ id: c!.id }, { status: 201 });
      }

      // Obrigações iniciais extraídas do termo de referência concluído.
      const obrigacoes = origem.rascunho.obrigacoes.length
        ? await db.insert(obrigacao).values(origem.rascunho.obrigacoes.map((o) => ({ organizacaoId: org, contratoId: c!.id, tipo: o.tipo, descricao: o.descricao })))
          .returning({ id: obrigacao.id, tipo: obrigacao.tipo })
        : [];
      await registrarEvento({
        organizacaoId: org, tipo: "criacao", entidade: "contrato", entidadeId: c!.id, atorId: sessao.usuarioId,
        payload: {
          numero, valor, continuo, reformaEdificioEquipamento: reforma, origem: "licitacao", licitacaoId: origem.licitacao.id, licitacaoNumero: origem.licitacao.numero,
          processoPreparatorioId: origem.processo?.id ?? null, lanceVencedorId: origem.vencedor?.id ?? null,
          // O que o usuário alterou em relação ao lance vencedor registrado fica na trilha.
          divergeDoVencedor: divergenciasDoVencedor(origem.vencedor, { fornecedorCnpj: cnpj, valorGlobal: valor }),
          obrigacoesDoTr: origem.rascunho.obrigacoes.map((o) => o.alinea),
        },
      }, db);
      for (const [i, o] of obrigacoes.entries()) {
        await registrarEvento({ organizacaoId: org, tipo: "criacao", entidade: "obrigacao", entidadeId: o.id, atorId: sessao.usuarioId, payload: { contratoId: c!.id, tipo: o.tipo, origem: "tr", alinea: origem.rascunho.obrigacoes[i]!.alinea, processoPreparatorioId: origem.processo!.id } }, db);
      }
      return NextResponse.json({ id: c!.id, obrigacoes: obrigacoes.length }, { status: 201 });
    });
  } catch (erro) {
    // Última barreira: o índice único parcial contrato_licitacao_uq recusa o segundo contrato da licitação.
    if (erro instanceof ErroContratosPncp) return NextResponse.json({ erro: erro.message }, { status: erro.status });
    const banco = erroDoBanco(erro);
    if (banco.codigo === VIOLACAO_UNICIDADE && banco.restricao === "contrato_pncp_uq") {
      return NextResponse.json({ erro: "Este contrato do PNCP já foi importado." }, { status: 409 });
    }
    if (banco.codigo === VIOLACAO_UNICIDADE && banco.restricao === "contrato_licitacao_uq") return NextResponse.json({ erro: LICITACAO_JA_TEM_CONTRATO }, { status: 409 });
    throw erro;
  }
}
