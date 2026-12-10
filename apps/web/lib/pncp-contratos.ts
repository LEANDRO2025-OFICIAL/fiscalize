import { normalizarNomePncp } from "@contratacao/domain";

const CONTROLE = /^(\d{14})-2-(\d{6})\/(\d{4})$/;
const TAMANHO_PAGINA = 30;

function registro(valor: unknown): Record<string, unknown> {
  return valor && typeof valor === "object" && !Array.isArray(valor) ? valor as Record<string, unknown> : {};
}

function texto(valor: unknown, max: number) {
  return typeof valor === "string" ? valor.trim().slice(0, max) : "";
}

function inteiro(valor: unknown) {
  return typeof valor === "number" && Number.isSafeInteger(valor) && valor >= 0 ? valor : 0;
}

function contratoPncp(valor: unknown) {
  const b = registro(valor);
  const pncp = texto(b.numeroControlePNCP, 30);
  if (!CONTROLE.test(pncp)) return null;

  const categoriaProcesso = normalizarNomePncp(b.categoriaProcesso);
  const tipoContrato = normalizarNomePncp(b.tipoContrato);
  const objetoContrato = texto(b.objetoContrato, 5120);
  const categoria = /\b(?:obras?|engenharia)\b/.test(categoriaProcesso) ? "engenharia" :
    /\b(?:compras?|bens)\b/.test(categoriaProcesso) ? "bens" : "servico";

  return {
    pncp,
    numero: texto(b.numeroContratoEmpenho, 40) || pncp,
    objeto: objetoContrato,
    dadosNatureza: { categoriaProcesso, tipoContrato, objetoContrato },
    fornecedorNome: texto(b.nomeRazaoSocialFornecedor, 200),
    fornecedorCnpj: texto(b.niFornecedor, 30),
    valorGlobal: typeof b.valorGlobal === "number" ? b.valorGlobal : 0,
    dataAssinatura: texto(b.dataAssinatura, 10),
    dataFim: texto(b.dataVigenciaFim, 10),
    categoria,
  };
}

export class ErroContratosPncp extends Error {
  constructor(mensagem: string, readonly status: number) {
    super(mensagem);
  }
}

async function consultar(url: URL): Promise<unknown> {
  const signal = AbortSignal.timeout(10_000);
  try {
    const resposta = await fetch(url, {
      cache: "no-store",
      redirect: "error",
      headers: { Accept: "application/json" },
      signal,
    });
    if (resposta.status === 204 || resposta.status === 404) {
      await resposta.body?.cancel();
      return null;
    }
    if (!resposta.ok) {
      await resposta.body?.cancel();
      throw new ErroContratosPncp("O PNCP não respondeu à consulta de contratos.", 502);
    }
    return await resposta.json();
  } catch (erro) {
    if (erro instanceof ErroContratosPncp) throw erro;
    if (signal.aborted) throw new ErroContratosPncp("O PNCP não respondeu a tempo.", 504);
    throw new ErroContratosPncp("Não foi possível consultar os contratos no PNCP.", 502);
  }
}

export async function consultarContratoPncp(controle: unknown) {
  const numero = typeof controle === "string" ? controle.trim() : "";
  const partes = CONTROLE.exec(numero);
  if (!partes) throw new ErroContratosPncp("Informe o número completo de controle do contrato no PNCP.", 422);
  const [, cnpj, sequencial, ano] = partes;
  const url = new URL(`https://pncp.gov.br/api/pncp/v1/orgaos/${cnpj}/contratos/${ano}/${Number(sequencial)}`);
  const dados = await consultar(url);
  if (dados === null) throw new ErroContratosPncp("Contrato não encontrado no PNCP.", 404);
  const contrato = contratoPncp(dados);
  if (contrato?.pncp !== numero) throw new ErroContratosPncp("O PNCP retornou dados inválidos para o contrato.", 502);
  return contrato;
}

export async function buscarContratosPncp(parametros: URLSearchParams) {
  const cnpj = (parametros.get("cnpj") ?? "").replace(/[./\s-]/g, "");
  const ano = parametros.get("ano") ?? "";
  const pagina = Number(parametros.get("pagina") ?? "1");
  if (!/^\d{14}$/.test(cnpj) || !/^20\d{2}$/.test(ano) || !Number.isSafeInteger(pagina) || pagina < 1) {
    throw new ErroContratosPncp("Informe CNPJ, ano e página válidos para consultar o PNCP.", 422);
  }

  const url = new URL("https://pncp.gov.br/api/consulta/v1/contratos");
  url.search = new URLSearchParams({
    cnpjOrgao: cnpj,
    dataInicial: `${ano}0101`,
    dataFinal: `${ano}1231`,
    pagina: String(pagina),
    tamanhoPagina: String(TAMANHO_PAGINA),
  }).toString();
  const dados = await consultar(url);
  if (dados === null) return { itens: [], totalPaginas: 0, total: 0 };
  const resposta = registro(dados);
  if (!Array.isArray(resposta.data) || resposta.data.length > TAMANHO_PAGINA) {
    throw new ErroContratosPncp("O PNCP retornou dados inválidos para a busca de contratos.", 502);
  }

  const itens = resposta.data.flatMap((dado: unknown) => {
    const item = contratoPncp(dado);
    if (!item?.pncp.startsWith(`${cnpj}-2-`)) return [];
    const { pncp, numero, objeto, fornecedorNome, valorGlobal, dataAssinatura, dataFim, categoria } = item;
    return [{ pncp, numero, objeto, fornecedorNome, valor: valorGlobal, assinatura: dataAssinatura, fim: dataFim, categoria }];
  });
  return { itens, totalPaginas: inteiro(resposta.totalPaginas), total: inteiro(resposta.totalRegistros) };
}
