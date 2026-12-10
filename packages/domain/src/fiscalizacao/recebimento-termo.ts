import { AVISO_REVISAO, PREENCHER, type Documento, type SecaoDocumento } from "../planejamento/tipos";

export const TITULO_TERMO_PROVISORIO = "Minuta de Termo de Recebimento Provisório";
export const TITULO_TERMO_DEFINITIVO = "Minuta de Termo de Recebimento Definitivo";

export type TipoTermoRecebimento = "provisorio" | "definitivo";

export interface DadosTermoRecebimento {
  tipo: TipoTermoRecebimento;
  contrato: { numero: string; objeto: string };
  fornecedor: { nome: string };
  recebimento: {
    data: string;
    situacao: "pendente" | "conforme" | "divergente";
    /** Texto cadastrado da verificação (parecer). */
    parecer?: string | null;
    /** Itens ou descrição cadastrados, quando houver. */
    itens?: string[];
    descricao?: string | null;
    /** Divergências cadastradas, quando houver. */
    divergencias?: string[];
    observacoes?: string | null;
  };
  medicao?: { numero: number; competencia: string } | null;
  responsavel?: { nome: string } | null;
}

const formatarDia = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
const texto = (valor: string) => valor.replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();
const lista = (linhas: string[]) => linhas.map((linha) => `- ${linha}`).join("\n");
const ROTULO_SITUACAO = { pendente: "Pendente", conforme: "Conforme", divergente: "Divergente" } as const;

export function gerarMinutaTermoRecebimento(dados: DadosTermoRecebimento): Documento {
  const { tipo, contrato, fornecedor, recebimento, medicao, responsavel } = dados;
  const definitivo = tipo === "definitivo";
  const secoes: SecaoDocumento[] = [];
  const adicionar = (titulo: string, conteudo: string, pendente = false) => {
    secoes.push({ id: String(secoes.length + 1), titulo, texto: conteudo, obrigatoria: true, pendente });
  };

  adicionar("Identificação", lista([
    `Contrato: ${texto(contrato.numero)}`,
    `Objeto do contrato: ${texto(contrato.objeto)}`,
    `Contratado: ${texto(fornecedor.nome)}`,
    `Data do recebimento: ${formatarDia(recebimento.data)}`,
    `Situação cadastrada: ${ROTULO_SITUACAO[recebimento.situacao]}`,
    ...(medicao ? [`Medição vinculada: nº ${medicao.numero}, competência ${formatarDia(medicao.competencia).slice(3)}`] : []),
  ]));

  const objeto: string[] = [];
  if (recebimento.descricao?.trim()) objeto.push(`Descrição cadastrada: ${texto(recebimento.descricao)}`);
  for (const item of recebimento.itens ?? []) objeto.push(texto(item));
  adicionar("Objeto recebido", objeto.length
    ? lista(objeto)
    : [`Objeto conforme contrato: ${texto(contrato.objeto)}`, PREENCHER("descrever os itens ou serviços efetivamente recebidos")].join("\n"), objeto.length === 0);

  const verificacao = [recebimento.parecer, recebimento.observacoes].filter((t): t is string => !!t?.trim()).map(texto);
  adicionar("Verificação realizada", verificacao.length ? verificacao.join("\n") : PREENCHER("descrever a verificação realizada"), verificacao.length === 0);

  if (recebimento.situacao === "divergente") {
    const divergencias = (recebimento.divergencias ?? []).map(texto).filter(Boolean);
    adicionar("Divergências", [
      ...(divergencias.length ? [lista(divergencias)] : []),
      PREENCHER("providências e prazo para correção"),
    ].join("\n"), true);
  }

  adicionar("Referência legal e contratual", PREENCHER("referência legal e contratual a conferir"), true);
  adicionar("Conclusão", PREENCHER(definitivo
    ? "conclusão do recebimento definitivo, aceite ou recusa"
    : "conclusão do recebimento provisório, sujeito à verificação posterior"), true);
  adicionar("Local e data", "Local e data: ______________________________");
  adicionar("Assinaturas", [
    "Contratado: ______________________________",
    `Responsável pelo recebimento: ${responsavel ? texto(responsavel.nome) : "______________________________"}`,
    ...(definitivo ? [`Responsável ou comissão de recebimento: ${PREENCHER("nome e cargo")}`] : []),
  ].join("\n"), false);

  return {
    titulo: definitivo ? TITULO_TERMO_DEFINITIVO : TITULO_TERMO_PROVISORIO,
    secoes,
    pendencias: [],
    aviso: `${AVISO_REVISAO} Confira os registros e complete a minuta antes de assinar.`,
  };
}
