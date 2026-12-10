import { AVISO_REVISAO, PREENCHER, brl, type Documento, type Pendencia, type SecaoDocumento } from "./tipos";

const MODALIDADES = {
  pregao: "Pregão",
  concorrencia: "Concorrência",
  dispensa: "Dispensa",
  inexigibilidade: "Inexigibilidade",
  leilao: "Leilão",
};

const CRITERIOS = {
  menor_preco: "Menor preço",
  melhor_tecnica: "Melhor técnica",
  maior_lance_oferta: "Maior lance ou oferta",
};

export interface LicitacaoParaEdital {
  numero: string;
  modalidade: keyof typeof MODALIDADES;
  criterio: keyof typeof CRITERIOS;
  objeto: string;
  dataAbertura: string;
  dataEncerramento: string;
  valorEstimado: string | number | null;
}

export const TITULO_MINUTA_EDITAL = "Minuta de Edital";
const REFERENCIA = "[referência legal a conferir]";

function resumoAlinea(tr: Documento, id: "a" | "g"): string | undefined {
  const secao = tr.secoes.find((s) => s.id === id);
  if (!secao || secao.pendente || !secao.texto.trim()) return undefined;

  const texto = secao.texto.trim();
  const limite = 600;
  // Extrato literal, para preservar as condições do TR e suas referências.
  if (texto.length <= limite) return texto;
  return texto.slice(0, limite + 1).replace(/\s+\S*$/, "") + "…";
}

export function gerarMinutaEdital(tr: Documento, licitacao: LicitacaoParaEdital | null | undefined): Documento {
  const pendencias = tr.pendencias.filter((p) => p.bloqueante)
    .map((p) => ({ ...p, mensagem: `Pendência bloqueante do TR: ${p.mensagem}` }));
  const secoes: SecaoDocumento[] = [];

  function secao(titulo: string, texto: string, falta?: Omit<Pendencia, "campo">) {
    const id = String(secoes.length + 1);
    if (falta) pendencias.push({ campo: `Edital.${id}`, ...falta });
    secoes.push({ id, titulo, texto, obrigatoria: true, pendente: !!falta });
  }

  function clausula(titulo: string, campo: string) {
    secao(titulo, PREENCHER(`${campo}. ${REFERENCIA}`), {
      mensagem: `Preencher e conferir a seção "${titulo}".`,
      bloqueante: false,
    });
  }

  if (licitacao) {
    const data = (iso: string) => iso.split("-").reverse().join("/");
    const semValor = licitacao.valorEstimado === null;
    secao("Preâmbulo", [
      `- Número: ${licitacao.numero}`,
      `- Modalidade: ${MODALIDADES[licitacao.modalidade]}`,
      `- Critério de julgamento: ${CRITERIOS[licitacao.criterio]}`,
      `- Objeto: ${licitacao.objeto}`,
      `- Data de abertura: ${data(licitacao.dataAbertura)}`,
      `- Data de encerramento: ${data(licitacao.dataEncerramento)}`,
      semValor ? PREENCHER("valor estimado da licitação") : `- Valor estimado: ${brl(Number(licitacao.valorEstimado))}`,
    ].join("\n"), semValor ? { mensagem: "Valor estimado ausente no cadastro da licitação.", bloqueante: false } : undefined);
  } else {
    secao("Preâmbulo", PREENCHER("dados da licitação vinculada"), {
      mensagem: "Vincule uma licitação ao processo para preencher o preâmbulo.",
      bloqueante: true,
    });
  }

  function secaoDoTr(titulo: string, id: "a" | "g", remissao: string) {
    const resumo = resumoAlinea(tr, id);
    secao(titulo, `${remissao}\n\n${resumo ?? PREENCHER(`${titulo}, conforme a alínea ${id} do TR`)}`,
      resumo ? undefined : { mensagem: `Completar a alínea ${id} do TR.`, bloqueante: true });
  }

  secaoDoTr("Objeto e especificações", "a", "As especificações completas constam do Termo de Referência (Anexo I).");
  clausula("Condições de participação", "Requisitos, impedimentos e condições de participação");
  clausula("Apresentação da proposta", "Forma de envio, conteúdo, validade e prazos da proposta");
  clausula("Julgamento", "Procedimento de julgamento conforme o critério do preâmbulo, aceitabilidade e desempate");
  clausula("Habilitação", "Documentos, requisitos e procedimento de habilitação");
  clausula("Recursos", "Prazos, forma de interposição e processamento de recursos");
  clausula("Sanções", "Infrações, sanções e procedimento de aplicação");
  secaoDoTr("Pagamento", "g", "Os critérios completos de medição e de pagamento constam do Termo de Referência (Anexo I).");
  clausula("Disposições finais", "Procedimentos para esclarecimentos, impugnações e demais disposições aplicáveis");
  secao("Relação de anexos", [
    "- Anexo I: Termo de Referência (TR)",
    "- Anexo II: Estudo Técnico Preliminar (ETP)",
    "- Anexo III: Modelo de proposta",
    "- Anexo IV: Minuta de contrato",
  ].join("\n"));

  const semTravessao = (texto: string) => texto.replace(/[^\S\r\n]*[\u2013\u2014][^\S\r\n]*/g, ", ");
  return {
    titulo: TITULO_MINUTA_EDITAL,
    secoes: secoes.map((s) => ({ ...s, texto: semTravessao(s.texto) })),
    pendencias: pendencias.map((p) => ({
      ...p,
      campo: semTravessao(p.campo),
      mensagem: semTravessao(p.mensagem),
      ...(p.fundamento && { fundamento: semTravessao(p.fundamento) }),
    })),
    aviso: AVISO_REVISAO,
  };
}
