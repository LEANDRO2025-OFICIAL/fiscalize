import { conciliacaoPncp, planejamento } from "@contratacao/domain";

const LIMITE_ITENS = 5_000;
const LIMITE_BYTES = 8 * 1024 * 1024;
const LIMITE_REQUISICOES = 100;
const TAMANHO_PAGINA = 100;
const LIMITE_TEMPO_MS = 20_000;

export class ErroPcaPncp extends Error {
  constructor(mensagem: string, readonly status: number) {
    super(mensagem);
  }
}

function respostaInvalida(): never {
  throw new ErroPcaPncp("O PNCP retornou dados inválidos ou incompletos para o PCA.", 502);
}

function inteiroPositivo(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isSafeInteger(valor) && valor > 0;
}

export async function consultarItensPcaPncp(cnpjCadastrado: string, ano: number) {
  const cnpj = conciliacaoPncp.normalizarCnpj(cnpjCadastrado);
  if (!/^[\d./\s-]+$/.test(cnpjCadastrado) || cnpj.length !== 14) {
    throw new ErroPcaPncp("Cadastre um CNPJ válido para o órgão antes de importar o PCA.", 422);
  }
  if (!inteiroPositivo(ano) || ano > 9999) {
    throw new ErroPcaPncp("Informe um ano válido para consultar o PCA no PNCP.", 422);
  }

  const base = `https://pncp.gov.br/api/pncp/v1/orgaos/${cnpj}/pca/${ano}`;
  const sinal = AbortSignal.timeout(LIMITE_TEMPO_MS);
  let bytesRestantes = LIMITE_BYTES;
  let requisicoes = 0;

  async function lerPagina(sufixo: string, pagina: number) {
    if (++requisicoes > LIMITE_REQUISICOES) {
      throw new ErroPcaPncp("O PCA excede o limite de consultas ao PNCP por importação.", 422);
    }
    const url = new URL(base + sufixo);
    url.searchParams.set("pagina", String(pagina));
    url.searchParams.set("tamanhoPagina", String(TAMANHO_PAGINA));

    const resposta = await fetch(url, {
      cache: "no-store",
      redirect: "error",
      headers: { Accept: "application/json" },
      signal: sinal,
    });
    if (resposta.status === 204 || resposta.status === 404) {
      await resposta.body?.cancel();
      return [];
    }
    if (!resposta.ok || !resposta.body) {
      await resposta.body?.cancel();
      throw new ErroPcaPncp("O PNCP não respondeu à consulta do PCA. Tente novamente mais tarde.", 502);
    }

    const leitor = resposta.body.getReader();
    const decodificador = new TextDecoder("utf-8", { fatal: true });
    let corpo = "";
    try {
      if (Number(resposta.headers.get("content-length")) > bytesRestantes) {
        throw new ErroPcaPncp("O PCA excede o limite de 8 MiB por importação.", 422);
      }
      while (true) {
        const { done, value } = await leitor.read();
        if (done) break;
        bytesRestantes -= value.byteLength;
        if (bytesRestantes < 0) {
          throw new ErroPcaPncp("O PCA excede o limite de 8 MiB por importação.", 422);
        }
        corpo += decodificador.decode(value, { stream: true });
      }
      corpo += decodificador.decode();
    } catch (erro) {
      await leitor.cancel().catch(() => undefined);
      if (erro instanceof TypeError && "code" in erro && erro.code === "ERR_ENCODING_INVALID_ENCODED_DATA") {
        respostaInvalida();
      }
      throw erro;
    }

    let dados: unknown;
    try {
      dados = JSON.parse(corpo);
    } catch {
      respostaInvalida();
    }
    if (!Array.isArray(dados) || dados.length > TAMANHO_PAGINA) respostaInvalida();
    return dados.map((registro: unknown) => {
      if (!registro || typeof registro !== "object" || Array.isArray(registro)) respostaInvalida();
      const item = registro as Record<string, unknown>;
      if (item.cnpj !== cnpj || item.anoPca !== ano) respostaInvalida();
      return item;
    });
  }

  try {
    const planos = new Map<number, boolean>();
    for (let pagina = 1; ; pagina++) {
      const unidades = await lerPagina("/consolidado/unidades", pagina);
      for (const { sequencialPca, quantidade } of unidades) {
        if (!inteiroPositivo(sequencialPca) || planos.has(sequencialPca)) respostaInvalida();
        planos.set(sequencialPca, quantidade === 0);
      }
      if (unidades.length < TAMANHO_PAGINA) break;
    }
    if (!planos.size) throw new ErroPcaPncp(`O órgão não publicou PCA no PNCP para ${ano}.`, 404);

    const itens: planejamento.ItemPcaPncp[] = [];
    for (const [sequencial, planoVazio] of planos) {
      const numeros = new Set<number>();
      for (let pagina = 1; ; pagina++) {
        const registros = await lerPagina(`/${sequencial}/itens`, pagina);
        if (pagina === 1 && !registros.length && !planoVazio) respostaInvalida();
        if (itens.length + registros.length > LIMITE_ITENS) {
          throw new ErroPcaPncp("O PCA excede o limite de 5.000 itens por importação.", 422);
        }
        for (const { sequencialPca, numeroItem } of registros) {
          if (sequencialPca !== sequencial || !inteiroPositivo(numeroItem) || numeros.has(numeroItem)) respostaInvalida();
          numeros.add(numeroItem);
        }
        try {
          itens.push(...planejamento.converterItensPcaPncp(registros));
        } catch {
          respostaInvalida();
        }
        if (registros.length < TAMANHO_PAGINA) break;
      }
    }
    if (!itens.length) throw new ErroPcaPncp(`O PCA publicado no PNCP para ${ano} não tem itens.`, 422);
    return itens;
  } catch (erro) {
    if (erro instanceof ErroPcaPncp) throw erro;
    if (sinal.aborted) {
      throw new ErroPcaPncp("O PNCP não respondeu a tempo. Tente novamente mais tarde.", 504);
    }
    throw new ErroPcaPncp("Não foi possível consultar o PNCP. Tente novamente mais tarde.", 502);
  }
}
