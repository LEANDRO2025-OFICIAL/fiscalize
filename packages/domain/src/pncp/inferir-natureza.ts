export interface DadosNaturezaPncp {
  categoriaProcesso?: unknown;
  tipoContrato?: unknown;
  objetoContrato?: unknown;
}

function normalizar(valor: unknown): string {
  if (typeof valor !== "string") return "";
  return valor.slice(0, 5120).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export function normalizarNomePncp(valor: unknown): string {
  return normalizar(valor && typeof valor === "object" && "nome" in valor ? valor.nome : valor);
}

const CONTINUO_TIPO = /^(?:servicos?|fornecimentos?) (?:continu[oa]s?|continuad[oa]s?)$/;
const NAO_CONTINUO_TIPO = /^(?:servicos?|fornecimentos?) nao (?:continu[oa]s?|continuad[oa]s?)$/;
const INICIO_OBJETO = /^(?:(?:contratacao|execucao) (?:de empresa especializada (?:para|na) (?:a )?)?(?:de )?)+/;
const CONTINUO_OBJETO = /^(?:prestacao (?:continua|continuada) de servicos?|(?:prestacao de )?servicos? (?:continuos?|continuados?|de natureza continua)|fornecimentos? (?:continuos?|continuados?|de natureza continua))\b/;
const NAO_CONTINUO = /^(?:(?:prestacao de )?servicos?|fornecimentos?) (?:nao continu[oa]s?|nao continuad[oa]s?|sem continuidade)\b/;
const COMPRA = /^(?:compra|aquisicao|fornecimento)\b/;
const OBRA = /^(?:obras? de )?(?:construcao|pavimentacao|demolicao)\b/;
const REFORMA = /^(?:obras? de )?reforma(?: e ampliacao)? (?:predial\b|(?:(?:de|da|do|das|dos) |em )?(?:(?:um|uma) )?(?:edificios?|edificac(?:ao|oes)|predios?|equipamentos?)\b)/;
const CONDICIONAL = /\b(?:eventua(?:l|is)|se necess[a-z]+|caso necess[a-z]+|quando necess[a-z]+|ou (?:reforma|substituicao|aquisicao))\b/;

export function inferirNaturezaPncp(dados: DadosNaturezaPncp): {
  continuo: boolean | null;
  reformaEdificioEquipamento: boolean;
  motivo: string;
} {
  const categoria = normalizarNomePncp(dados.categoriaProcesso);
  const tipo = normalizarNomePncp(dados.tipoContrato);
  const objeto = normalizar(dados.objetoContrato).replace(INICIO_OBJETO, "");
  const reformaEdificioEquipamento = REFORMA.test(objeto) && !CONDICIONAL.test(objeto);
  const sinalContinuo = CONTINUO_TIPO.test(tipo) || CONTINUO_TIPO.test(categoria) || CONTINUO_OBJETO.test(objeto);
  const obra = /^obras?$/.test(categoria) || /^obras?$/.test(tipo) || OBRA.test(objeto) || reformaEdificioEquipamento;
  const compraUnica = COMPRA.test(objeto) && /\bentrega unica\b/.test(objeto);
  const sinalNaoContinuo = NAO_CONTINUO_TIPO.test(tipo) || NAO_CONTINUO_TIPO.test(categoria) ||
    NAO_CONTINUO.test(objeto) || obra || compraUnica;

  let continuo: boolean | null = null;
  let motivo = "O PNCP não traz indicação inequívoca de continuidade.";
  if (sinalContinuo && sinalNaoContinuo) {
    motivo = "O PNCP traz indicações conflitantes sobre continuidade.";
  } else if (sinalContinuo) {
    continuo = true;
    motivo = "O tipo, a categoria ou o objeto indica expressamente serviço ou fornecimento contínuo.";
  } else if (sinalNaoContinuo) {
    continuo = false;
    if (obra) motivo = "A categoria, o tipo ou o objeto identifica uma obra ou reforma específica.";
    else if (compraUnica) motivo = "O objeto prevê compra ou fornecimento em entrega única.";
    else motivo = "O tipo, a categoria ou o objeto indica expressamente contratação sem continuidade.";
  }

  if (reformaEdificioEquipamento) motivo += " O objeto identifica reforma de edifício ou de equipamento.";
  return { continuo, reformaEdificioEquipamento, motivo };
}
