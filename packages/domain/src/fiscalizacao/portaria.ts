import { AVISO_REVISAO, PREENCHER, type Documento, type SecaoDocumento } from "../planejamento/tipos";

export const TITULO_MINUTA_PORTARIA = "Minuta de Portaria de Designação de Gestor e Fiscais do Contrato";
export const RODAPE_PORTARIA = "Minuta para conferência e assinatura pela autoridade competente.";
/** Único texto de fundamento legal permitido: a referência é conferida por quem assina. */
export const REFERENCIA_LEGAL_PORTARIA = "[referência legal a conferir]";

export interface PessoaPortaria { nome: string; matricula?: string | null }

export interface DadosPortariaDesignacao {
  contrato: { numero: string; objeto: string; dataAssinatura: string; dataFim: string };
  contratada: { nome: string };
  /** O cadastro hoje guarda um único fiscal por contrato, sem distinguir a função. */
  fiscalCadastrado?: { nome: string } | null;
  gestor?: PessoaPortaria | null;
  fiscalTecnico?: PessoaPortaria | null;
  fiscalAdministrativo?: PessoaPortaria | null;
  suplentes?: PessoaPortaria[];
}

const formatarDia = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
const texto = (valor: string) => valor.replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();

export function montarPortariaDesignacao(dados: DadosPortariaDesignacao): Documento {
  const { contrato, contratada } = dados;
  const secoes: SecaoDocumento[] = [];
  const adicionar = (titulo: string, conteudo: string, pendente = false) => {
    secoes.push({ id: String(secoes.length + 1), titulo, texto: conteudo, obrigatoria: true, pendente });
  };
  const rotulo = (pessoa: PessoaPortaria) => (pessoa.matricula?.trim() ? `${texto(pessoa.nome)}, matrícula ${texto(pessoa.matricula)}` : texto(pessoa.nome));
  const nome = (pessoa: PessoaPortaria | null | undefined, campo: string) => (pessoa?.nome ? rotulo(pessoa) : PREENCHER(campo));

  const fiscalTecnico = dados.fiscalTecnico?.nome
    ? rotulo(dados.fiscalTecnico)
    : dados.fiscalCadastrado?.nome
      ? PREENCHER(`confirmar a função do fiscal cadastrado no contrato, ${texto(dados.fiscalCadastrado.nome)}, e informar a matrícula`)
      : PREENCHER("nome e matrícula do fiscal técnico");
  const suplentes = (dados.suplentes ?? []).filter((s) => s.nome);

  adicionar("Número e ano da portaria", PREENCHER("número e ano da portaria"), true);
  adicionar("Ementa", `Designa o gestor e os fiscais do Contrato nº ${texto(contrato.numero)}, celebrado com ${texto(contratada.nome)}, cujo objeto é ${texto(contrato.objeto)}.`);
  adicionar("Autoridade e fundamento", [
    `A autoridade competente, ${PREENCHER("cargo e nome da autoridade")}, no uso de suas atribuições e com fundamento em ${REFERENCIA_LEGAL_PORTARIA}, resolve:`,
  ].join("\n"));
  adicionar("Contrato objeto da designação", [
    `Contrato nº ${texto(contrato.numero)}, firmado com ${texto(contratada.nome)}.`,
    `Objeto: ${texto(contrato.objeto)}.`,
    `Vigência do contrato: de ${formatarDia(contrato.dataAssinatura)} a ${formatarDia(contrato.dataFim)}.`,
  ].join("\n"));
  adicionar("Designação", [
    `Fica designado como gestor do contrato ${nome(dados.gestor, "nome, cargo e matrícula do gestor")}.`,
    `Fica designado como fiscal técnico ${fiscalTecnico}.`,
    `Fica designado como fiscal administrativo ${nome(dados.fiscalAdministrativo, "nome e matrícula do fiscal administrativo")}.`,
    suplentes.length
      ? `Ficam designados como suplentes, para substituir os titulares em seus impedimentos e afastamentos: ${suplentes.map(rotulo).join("; ")}.`
      : `Ficam designados como suplentes, para substituir os titulares em seus impedimentos e afastamentos: ${PREENCHER("nomes e matrículas dos suplentes")}.`,
  ].join("\n"));
  adicionar("Atribuições do gestor", [
    "Compete ao gestor a coordenação das atividades de fiscalização, o acompanhamento da execução contratual em seu conjunto e a interlocução com a contratada em questões de ordem geral.",
    "Cabe ao gestor, ainda, zelar pelo cumprimento das cláusulas contratuais, analisar pedidos de alteração, prorrogação e reajuste, e submeter à autoridade competente as decisões que excedam sua competência.",
  ].join("\n"));
  adicionar("Atribuições dos fiscais", [
    "Compete ao fiscal técnico acompanhar a execução do objeto, verificar a conformidade com as especificações e os prazos contratados, registrar as ocorrências e atestar a realização dos serviços ou o fornecimento dos bens.",
    "Compete ao fiscal administrativo acompanhar o cumprimento das obrigações trabalhistas, previdenciárias, fiscais e documentais da contratada, bem como o controle de saldos, empenhos e pagamentos.",
    "Os fiscais deverão comunicar ao gestor, por escrito, qualquer irregularidade que exija decisão superior e manter registro das ocorrências em meio que permita a posterior consulta.",
  ].join("\n"));
  adicionar("Atribuições dos suplentes", "Os suplentes exercerão as atribuições do titular durante seus impedimentos e afastamentos, assumindo o acompanhamento do contrato no estado em que se encontrar e registrando a passagem das informações pendentes.");
  adicionar("Vigência da portaria", `Esta portaria entra em vigor na data de sua assinatura e produz efeitos até o encerramento do contrato, inclusive em eventual prorrogação, ou até que outra portaria a revogue ou altere a designação.`);
  adicionar("Local e data", PREENCHER("local e data da assinatura"), true);
  adicionar("Assinatura", PREENCHER("nome, cargo e assinatura da autoridade competente"), true);
  adicionar("Conferência", RODAPE_PORTARIA);

  return { titulo: TITULO_MINUTA_PORTARIA, secoes, pendencias: [], aviso: AVISO_REVISAO };
}
