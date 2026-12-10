import { AVISO_REVISAO, PREENCHER, type Documento, type SecaoDocumento } from "../planejamento/tipos";

export const TITULO_MINUTA_NOTIFICACAO = "Minuta de Notificação ao Contratado";

export interface DadosNotificacao {
  contrato: { numero: string; objeto: string };
  fornecedor: { nome: string };
  /** Informe exatamente um entre ocorrencia e penalidade. */
  ocorrencia?: { tipo: string; gravidade: string; descricao: string; criadoEm: string };
  penalidade?: { tipo: string; justificativa: string; baseLegal?: string | null; contraditorio?: string | null; criadoEm: string };
  /** Data limite cadastrada (AAAA-MM-DD); ausente gera campo a preencher. */
  prazoResposta?: string | null;
  fiscal?: { nome: string } | null;
}

const formatarDia = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
const texto = (valor: string) => valor.replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();
const lista = (linhas: string[]) => linhas.map((linha) => `- ${linha}`).join("\n");

export function gerarMinutaNotificacao(dados: DadosNotificacao): Documento {
  const { contrato, fornecedor, ocorrencia, penalidade, fiscal } = dados;
  if (!ocorrencia === !penalidade) throw new Error("Informe uma ocorrência ou uma penalidade, e não ambas.");

  const secoes: SecaoDocumento[] = [];
  const adicionar = (titulo: string, conteudo: string, pendente = false) => {
    secoes.push({ id: String(secoes.length + 1), titulo, texto: conteudo, obrigatoria: true, pendente });
  };

  adicionar("Qualificação", lista([
    `Contrato: ${texto(contrato.numero)}`,
    `Objeto: ${texto(contrato.objeto)}`,
    `Contratado: ${texto(fornecedor.nome)}`,
  ]));

  if (ocorrencia) {
    adicionar("Fatos", lista([
      `Data do registro: ${formatarDia(ocorrencia.criadoEm)}`,
      `Tipo: ${texto(ocorrencia.tipo)}`,
      `Gravidade: ${texto(ocorrencia.gravidade)}`,
      `Descrição cadastrada: ${texto(ocorrencia.descricao)}`,
    ]));
  } else if (penalidade) {
    adicionar("Fatos", lista([
      `Data do registro: ${formatarDia(penalidade.criadoEm)}`,
      `Penalidade em análise: ${texto(penalidade.tipo)}`,
      `Justificativa cadastrada: ${texto(penalidade.justificativa)}`,
      ...(penalidade.baseLegal ? [`Base legal cadastrada pelo órgão: ${texto(penalidade.baseLegal)}`] : []),
      ...(penalidade.contraditorio ? [`Contraditório cadastrado: ${texto(penalidade.contraditorio)}`] : []),
    ]));
  }

  const textoProvidencia = ocorrencia
    ? "Fica o contratado notificado para regularizar a situação descrita e apresentar resposta ao órgão."
    : "Fica o contratado notificado para apresentar defesa.";
  adicionar("Providência exigida e prazo", [
    textoProvidencia,
    PREENCHER("especificar a providência exigida"),
    ...(dados.prazoResposta
      ? [`Prazo para resposta: ${formatarDia(dados.prazoResposta)}.`]
      : ["Prazo para resposta:", PREENCHER("informar o prazo para resposta")]),
  ].join("\n"), true);
  adicionar("Consequências possíveis", PREENCHER("consequências e referência legal e contratual a conferir"), true);
  adicionar("Local e data", "Local e data: ______________________________");
  adicionar("Assinatura", [
    "Assinatura: ______________________________",
    `Fiscal ou gestor do contrato: ${fiscal ? texto(fiscal.nome) : "______________________________"}`,
  ].join("\n"));

  return {
    titulo: TITULO_MINUTA_NOTIFICACAO,
    secoes,
    pendencias: [],
    aviso: `${AVISO_REVISAO} Confira os registros e complete a minuta antes de assinar.`,
  };
}
