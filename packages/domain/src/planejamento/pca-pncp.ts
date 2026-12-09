import { folgaParaEscala, valorParaCriticidade } from "./risco";

export interface ItemPcaPncp {
  objeto: string;
  quantidade: string | null;
  valorEstimado: string | null;
  unidadeResponsavel: string | null;
  prazo: string | null;
  categoria: string | null;
}

function texto(valor: unknown, campo: string, maximo: number) {
  if (valor == null) return null;
  if (typeof valor !== "string" || valor.includes("\0") || valor.length > maximo) {
    throw new Error(`Campo inválido no item do PCA (${campo}).`);
  }
  return valor.trim() || null;
}

const quantidadeDecimal = new Intl.NumberFormat("en-US", {
  useGrouping: false, minimumFractionDigits: 4, maximumFractionDigits: 4,
});
const valorDecimal = new Intl.NumberFormat("en-US", {
  useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2,
});

function decimal(valor: unknown, formato: Intl.NumberFormat, maxInteiros: number, campo: string) {
  if (valor == null) return null;
  if (typeof valor === "number" && Number.isFinite(valor) && valor >= 0) {
    const resultado = formato.format(valor === 0 ? 0 : valor);
    if (resultado.split(".")[0]!.length <= maxInteiros) return resultado;
  }
  throw new Error(`Campo inválido no item do PCA (${campo}).`);
}

function dataDesejada(valor: unknown) {
  const textoData = texto(valor, "dataDesejada", 10);
  if (!textoData) return null;
  const data = new Date(`${textoData}T00:00:00Z`);
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(textoData) ||
      !Number.isFinite(data.getTime()) || data.toISOString().slice(0, 10) !== textoData) {
    throw new Error("Data desejada inválida no item do PCA.");
  }
  return textoData;
}

// GET /api/pncp/v1/orgaos/{cnpj}/pca/{ano}/{sequencial}/itens devolve um array.
export function converterItensPcaPncp(resposta: unknown): ItemPcaPncp[] {
  if (!Array.isArray(resposta)) throw new Error("Lista de itens do PCA inválida.");
  return resposta.map((registro: unknown) => {
    if (!registro || typeof registro !== "object" || Array.isArray(registro)) {
      throw new Error("Item do PCA inválido.");
    }
    const item = registro as Record<string, unknown>;
    const objeto = texto(item.descricao, "descricao", 2048);
    if (!objeto) throw new Error("Item do PCA sem descrição.");
    return {
      objeto,
      quantidade: decimal(item.quantidade, quantidadeDecimal, 11, "quantidade"),
      valorEstimado: decimal(item.valorTotal, valorDecimal, 13, "valorTotal"),
      unidadeResponsavel: texto(item.unidadeRequisitante, "unidadeRequisitante", 2048),
      prazo: dataDesejada(item.dataDesejada),
      categoria: texto(item.categoriaItemPcaNome, "categoriaItemPcaNome", 255)
        ?? texto(item.nomeClassificacao, "nomeClassificacao", 255)
        ?? texto(item.classificacaoSuperiorNome, "classificacaoSuperiorNome", 255),
    };
  });
}

export function fatoresRiscoPcaPncp(item: ItemPcaPncp, hoje: string) {
  const dias = item.prazo === null ? 0 :
    (Date.parse(item.prazo) - Date.parse(hoje)) / 86_400_000;
  return {
    criticidade: item.valorEstimado === null ? 5 : valorParaCriticidade(Number(item.valorEstimado)),
    dependencia: 3,
    historico: 3,
    folga: folgaParaEscala(Math.max(0, dias)),
  };
}
