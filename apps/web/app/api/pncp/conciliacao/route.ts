import { and, eq, isNotNull } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { contrato } from "@contratacao/db/schema";
import { conciliacaoPncp } from "@contratacao/domain";
import { exigirMesmaOrigem } from "../../../../lib/origem";
import { LIMITE_CSV_PNCP, podeConciliarPncp, type RespostaConciliacaoPncp } from "../../../../lib/pncp-conciliacao";
import { getSessao } from "../../../../lib/sessao";

const { parseCsvErp, conciliar, exportarCsv } = conciliacaoPncp;

function arquivoGrande() {
  return Response.json({ erro: "O arquivo CSV deve ter no máximo 2 MB." }, { status: 413 });
}

export async function POST(request: Request) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;

  const sessao = await getSessao();
  if (!podeConciliarPncp(sessao.papel)) {
    return Response.json({ erro: "Sem permissão para conciliar contratos com o PNCP." }, { status: 403 });
  }

  const tipo = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
  if (tipo !== "text/csv") {
    return Response.json({ erro: "Envie um arquivo no formato text/csv." }, { status: 415 });
  }
  if (Number(request.headers.get("content-length")) > LIMITE_CSV_PNCP) return arquivoGrande();

  // Limita os bytes efetivamente recebidos, inclusive quando Content-Length está ausente.
  const leitor = request.body?.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let texto = "";
  let bytes = 0;
  try {
    while (leitor) {
      const { done, value } = await leitor.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > LIMITE_CSV_PNCP) {
        await leitor.cancel().catch(() => {});
        return arquivoGrande();
      }
      texto += decoder.decode(value, { stream: true });
    }
    texto += decoder.decode();
  } catch {
    await leitor?.cancel().catch(() => {});
    return Response.json({ erro: "Não foi possível ler o arquivo. Envie um CSV em UTF-8." }, { status: 422 });
  } finally {
    leitor?.releaseLock();
  }
  if (texto.includes("\0")) {
    return Response.json({ erro: "Envie um arquivo CSV de texto em UTF-8." }, { status: 422 });
  }

  const { registros, erros } = parseCsvErp(texto);
  if (erros.length > 0) {
    return Response.json({ erro: "Corrija os erros no CSV e envie o arquivo novamente.", erros: erros.slice(0, 5) }, { status: 422 });
  }
  if (registros.length === 0) {
    return Response.json({ erro: "O CSV deve conter pelo menos um contrato." }, { status: 422 });
  }

  const contratos = await comOrganizacao(sessao.organizacaoId, (db) =>
    db.select({
      numero: contrato.numero,
      objeto: contrato.objeto,
      fornecedorNome: contrato.fornecedorNome,
      fornecedorCnpj: contrato.fornecedorCnpj,
      valorGlobal: contrato.valorGlobal,
      dataAssinatura: contrato.dataAssinatura,
      pncpNumeroControle: contrato.pncpNumeroControle,
    })
      .from(contrato)
      .where(and(eq(contrato.organizacaoId, sessao.organizacaoId), isNotNull(contrato.pncpNumeroControle)))
      .orderBy(contrato.numero, contrato.id)
  );

  const pncp = contratos.flatMap((c) => c.pncpNumeroControle?.trim() ? [{
    numeroControlePNCP: c.pncpNumeroControle,
    numeroContratoEmpenho: c.numero,
    anoContrato: Number(/(?:^|[^\d])(\d{4})$/.exec(c.numero.trim())?.[1] ?? c.dataAssinatura.slice(0, 4)),
    niFornecedor: c.fornecedorCnpj,
    nomeRazaoSocialFornecedor: c.fornecedorNome,
    objetoContrato: c.objeto,
    valorGlobal: Number(c.valorGlobal),
    dataAssinatura: c.dataAssinatura,
    // O cadastro local vincula o contrato ao PNCP, mas não armazena a data de publicação.
    dataPublicacaoPncp: null,
  }] : []);

  const resultado = conciliar(registros, pncp, { hoje: new Date().toISOString().slice(0, 10) });
  const resposta: RespostaConciliacaoPncp = {
    casados: resultado.casados,
    soNoErp: resultado.soNoErp,
    soNoPncp: resultado.soNoPncp,
    publicadosForaDoPrazo: resultado.publicadosForaDoPrazo,
    resumo: resultado.resumo,
    csv: exportarCsv(resultado, { incluirReferencias: false, fonteLocal: true }),
  };
  return Response.json(resposta, { headers: { "Cache-Control": "no-store" } });
}
