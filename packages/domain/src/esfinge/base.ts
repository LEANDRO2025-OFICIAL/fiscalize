export type Papel = "contador" | "controlador" | "responsavel_modulo" | "gestor" | "rh" | "juridico" | "ti_erp";
export type ModuloEsfinge = "Pessoal" | "Contábil" | "Jurídicos" | "Controle Interno" | "Gestão fiscal" | "Execução" | "Planejamento" | "Fonte/CO" | "Vários";
export type Gravidade = "impeditiva" | "alerta" | "indefinida";

export interface RegraConhecida {
  codigo: string;
  modulo: ModuloEsfinge;
  titulo: string;
  causaProvavel: string;
  gravidade: Gravidade;
  setorOrigem: string;
  quemResolve: string;
  passos: string[];
  ondeNoErp?: string;
  tribunal: "TCE-MS";
  versao: string;
  dataOrientacao: string;
  conferida: false;
}

export interface PerguntaFluxo {
  id: string;
  pergunta: string;
  resposta: string;
  papeis: Papel[];
  palavrasChave: string[];
  versao: string;
  conferida: false;
}

export const VERSAO_BASE = "base-2026-11";
export const AVISO_CONFERIR = "A conferir no manual vigente do TCE.";

const ERP_GENERICO = "Cadastro/lançamento correspondente no módulo do ERP (menu varia por fornecedor; confirme com o suporte do ERP)";

const r = (
  codigo: string,
  modulo: ModuloEsfinge,
  titulo: string,
  causaProvavel: string,
  gravidade: Gravidade,
  setorOrigem: string,
  quemResolve: string,
  passos: string[],
  ondeNoErp: string | undefined = ERP_GENERICO,
  dataOrientacao = "2026-11",
): RegraConhecida => ({
  codigo, modulo, titulo, causaProvavel, gravidade, setorOrigem, quemResolve, passos,
  ...(ondeNoErp === undefined ? {} : { ondeNoErp }),
  tribunal: "TCE-MS", versao: VERSAO_BASE, dataOrientacao, conferida: false,
});

export const REGRAS: RegraConhecida[] = [
  r("CON700", "Pessoal", "Cruzamento folha × contabilidade",
    "Valores da folha não batem com a contabilidade, em geral por classificação dos componentes ou por Tabela 74 desatualizada no manual.",
    "alerta", "RH e Contabilidade", "ERP + jurisdicionado",
    ["Conferir a classificação dos componentes da folha.", "Comparar com a Tabela 74, lembrando que o manual esteve defasado em relação à regra.", "Mapear rubricas e reenviar a remessa se houver ajuste."]),
  r("CON708", "Pessoal", "Dados ativos sem ingresso correspondente",
    "Agente ativo na remessa sem ingresso localizado; pode faltar vínculo, ato ou datas coerentes.",
    "indefinida", "RH", "ERP + jurisdicionado",
    ["Conferir vínculo, ato e datas de ingresso/vigência.", "Se a regra listar apenas efetivos onde se esperavam temporários, pedir revisão ao TCE.", "Considerar que o corte histórico da regra foi contestado nas discussões."]),
  r("CON229", "Contábil", "Contrato ou convênio não localizado",
    "Documento de identificação do contrato/convênio mudou de formato; ajuste foi publicado. Se persistir, dados de identificação podem divergir.",
    "alerta", "Contabilidade e Jurídico", "ERP ou TCE",
    ["Verificar se o ERP já está com o ajuste de formato aplicado.", "Persistindo, conferir UG, exercício, número e participante.", "Acionar o suporte com esses dados."]),
  r("CON072", "Gestão fiscal", "Publicidade do RGF cobrada no bimestre",
    "Publicidade do RGF semestral foi exigida em remessa bimestral; após ajuste, o caso discutido foi liberado sem esse registro.",
    "indefinida", "Controle Interno / Gestão fiscal", "TCE + jurisdicionado",
    ["Conferir se o período da remessa exige mesmo o registro de publicidade.", "Se a cobrança parecer indevida, acionar o TCE informando o ajuste já divulgado."],
    undefined),
  r("CON235", "Contábil", "Saldo em conta de encerramento",
    "Saldo remanescente em conta de encerramento, com relato de dedução ausente no JSON.",
    "indefinida", "Contabilidade", "ERP + contador",
    ["Conferir se a dedução consta no JSON gerado.", "Foi sugerido ajustar apenas dezembro, sem reabrir os demais meses."]),
  r("CON729", "Pessoal", "Ingresso sem indicação de concurso ou seleção",
    "Ingresso sem vínculo com edital/resultado de seleção.",
    "indefinida", "RH", "Jurisdicionado + ERP",
    ["Vincular o ingresso ao edital e ao resultado do concurso ou seleção.", "Para ingresso temporário, a conversa registra exceção temporária nos campos; verificar se ainda vale."]),
  r("CON705", "Pessoal", "Agente ativo ausente da folha",
    "Agente cadastrado como ativo não aparece na folha do período.",
    "indefinida", "RH", "ERP + jurisdicionado",
    ["Conferir folha, afastamento e desligamento reais.", "Casos de cessão sem ônus e de colegiado sem pagamento geraram alertas discutidos; verificar se se aplicam."]),
  r("CON156", "Pessoal", "Ingresso efetivo sem parecer do controle interno no prazo",
    "Parecer do controle interno sobre ingresso de efetivo não remetido no prazo.",
    "indefinida", "Controle Interno", "Controlador / jurisdicionado",
    ["Remeter o parecer do controle interno.", "Se o bloqueio parecer prematuro, conferir as datas e acionar o TCE."],
    undefined),
  r("CON266", "Jurídicos", "Peça exigida ausente ou rejeitada",
    "Peça obrigatória ausente, ou com assinatura/pesquisa textual rejeitada.",
    "indefinida", "Jurídico / Licitações", "Jurisdicionado + ERP ou TCE",
    ["Conferir os quadros do manual quanto às peças exigidas.", "Verificar pesquisa textual e assinatura digital do PDF.", "Persistindo, enviar a peça ao suporte."]),
  r("HTTP 400", "Vários", "Retorno genérico de requisição",
    "Código genérico com causas distintas, inclusive ratificação prévia pendente e falha de integração.",
    "indefinida", "Depende da mensagem interna", "Conforme a causa indicada",
    ["Ler a mensagem interna do retorno, não só o código.", "Tratar a causa indicada (por exemplo, ratificação prévia ou integração).", "Ao pedir ajuda, informar mensagem, regra, módulo e competência."],
    undefined),
  r("CON157", "Pessoal", "Temporário sem parecer no prazo",
    "Parecer sobre ingresso de temporário não enviado; descrito como alerta após 60 dias do início da vigência.",
    "alerta", "Controle Interno", "Controlador / jurisdicionado",
    ["Enviar o parecer do controle interno.", "Conferir a contagem dos 60 dias a partir do início da vigência."],
    undefined),
  r("CON192", "Pessoal", "Tipo de cargo incompatível com vínculo",
    "Combinação cargo/vínculo fora da matriz esperada; foi relatada defasagem entre regra e manual.",
    "indefinida", "RH", "TCE + ERP",
    ["Conferir as Tabelas 10 e 103.", "Verificar a matriz cargo/vínculo e, se divergir do manual, relatar ao TCE."]),
  r("CON605", "Contábil", "Conciliação do grupo 1.1.4 sem conta corrente bancária",
    "Conciliação remetida para o grupo 1.1.4 sem conta corrente bancária associada.",
    "indefinida", "Contabilidade", "ERP + contador",
    ["Verificar se a conciliação é devida para esse grupo.", "No caso discutido, suprimir essa conciliação resolveu."]),
  r("CON226", "Contábil", "Dívida fundada fora do cadastro localizado",
    "Dívida fundada referenciada sem correspondência no cadastro localizado.",
    "indefinida", "Contabilidade / Dívida", "TCE + ERP",
    ["Conferir o cadastro de dívida fundada e a referência usada.", "Acionar o suporte; o erro voltou após reenvio no caso relatado."]),
  r("CON275", "Jurídicos", "Aditivo com item contratado na remessa",
    "Aditivo dos tipos 11, 12, 15 ou 17 enviado com item contratado.",
    "indefinida", "Jurídico / Contratos", "Jurisdicionado + ERP",
    ["Conferir o tipo do aditivo e os itens enviados.", "Retirar itens contratados quando o tipo não os comporta.", "O reenvio ficou sem confirmação na conversa; acompanhar com o suporte."]),
  r("CON205", "Contábil", "Saldos de abertura e encerramento divergentes",
    "Saldos de abertura e encerramento não conferem por conta corrente.",
    "indefinida", "Contabilidade", "ERP + contador",
    ["Conferir os saldos por conta corrente.", "Enviar o cadastro bancário de 2026 antes dos registros, conforme orientação de leiaute."]),
  r("CON152", "Pessoal", "Quadro de vagas ausente para o cargo",
    "Cargo sem quadro de vagas previsto na base remetida (existência do quadro, distinta do saldo de vagas).",
    "indefinida", "RH", "Jurisdicionado + ERP",
    ["Enviar o quadro de vagas previsto para o cargo.", "Distinguir existência do quadro de saldo de vagas."]),
  r("CON164", "Execução", "Empenho referencia contrato inexistente",
    "Empenho aponta contrato que não consta no cadastro.",
    "impeditiva", "Contabilidade e Contratos", "Jurisdicionado + ERP",
    ["Remeter o contrato ou corrigir o vínculo antes do empenho.", "Reenviar a remessa de execução depois do ajuste."]),
  r("CO 7011", "Planejamento", "Tabela fonte/CO para validar orçamento de 2026",
    "Tabela de fonte/CO solicitada para validar o orçamento de 2026 ainda sem publicação, sem data confirmada na conversa.",
    "indefinida", "Planejamento / Orçamento", "TCE + ERP",
    ["Aguardar a publicação da tabela pelo TCE.", "Atualizar o ERP quando a tabela sair."]),
  r("CON642", "Fonte/CO", "FR 799 incompatível com CO 7400 no empenho",
    "Combinação fonte de recurso 799 com CO 7400 recusada no empenho relatado; retorno não impeditivo, sem combinação substituta confirmada.",
    "alerta", "Contabilidade / Orçamento", "TCE + ERP",
    ["Registrar a combinação usada e acompanhar o retorno do TCE.", "Não há combinação substituta confirmada nas conversas."]),
];

const p = (
  id: string, pergunta: string, resposta: string, papeis: Papel[], palavrasChave: string[],
): PerguntaFluxo => ({ id, pergunta, resposta, papeis, palavrasChave, versao: VERSAO_BASE, conferida: false });

export const PERGUNTAS: PerguntaFluxo[] = [
  p("F01", "Quem ratifica?",
    "O responsável de cada módulo ratifica por UG; depois, o controlador geral do Executivo faz a ratificação geral, inclusive para consolidar a Câmara.",
    ["controlador", "responsavel_modulo", "gestor"], ["ratifica", "ratificar", "ratificacao", "camara", "controlador", "quem"]),
  p("F02", "Como corrigir competência já ratificada?",
    "Solicitar cancelamento geral com justificativa, indo do mês mais recente até o mês alvo, e reabrir os módulos afetados; sujeito à autorização do TCE.",
    ["controlador", "responsavel_modulo"], ["corrigir", "reabrir", "reabertura", "cancelamento", "cancelar", "competencia", "ratificada"]),
  p("F03", "Quando aparecem os eventos de contas?",
    "Depois da ratificação geral de dezembro. Se não aparecerem, verificar a fila e abrir chamado.",
    ["controlador", "contador", "gestor"], ["eventos", "contas", "aparecem", "fila", "pdf", "relatorio", "dezembro"]),
  p("F04", "É preciso reratificar para atualizar anexos?",
    "A orientação mudou em maio: primeiro reabrir dezembro; depois, unidades já ratificadas passaram a receber regeneração automática dos eventos excluídos. Confirmar qual vale hoje.",
    ["controlador", "contador"], ["reratificar", "reratificacao", "atualizar", "anexos", "regeneracao", "reabrir"]),
  p("F05", "Como tratar divergência no balanço?",
    "Comparar os dados do ERP com os do e-Sfinge e, conforme orientação de maio, usar a opção de relatar divergência no evento de assinatura.",
    ["contador", "controlador"], ["divergencia", "balanco", "demonstrativo", "relatar", "assinatura", "diferenca"]),
  p("F06", "Por que o ofício não aparece?",
    "Conferir questionários, notas, pareceres e assinaturas pendentes. O ofício aparece para o gestor atual.",
    ["gestor", "controlador"], ["oficio", "aparece", "questionario", "notas", "pareceres", "assinaturas", "gestor"]),
  p("F07", "UG ativa sem movimento precisa entregar?",
    "Sim. Gerar remessa contábil vazia pelo ERP e seguir o fluxo normal. UG extinta exige regularização cadastral.",
    ["contador", "ti_erp", "responsavel_modulo"], ["sem", "movimento", "vazia", "ativa", "extinta", "lancamentos", "ug"]),
  p("F08", "Há modelo de relatório e parecer?",
    "A conversa orientou adaptar o modelo anterior aos itens da Resolução 273 e separar relatório de parecer.",
    ["controlador"], ["modelo", "relatorio", "parecer", "resolucao", "273"]),
  p("F09", "Onde remeter execução de contrato e aditivo?",
    "A execução vai no módulo orçamentário; aditivos e apostilamentos vão em Atos Jurídicos.",
    ["juridico", "contador", "responsavel_modulo"], ["execucao", "contrato", "aditivo", "apostila", "apostilamento", "remeter", "atos"]),
  p("F10", "Como enviar adesão a ata?",
    "Em 2025 a orientação era remeter contrato e execução; em fevereiro de 2026 foi relatada mudança para Compra Direta com natureza própria. Confirmar a versão aplicável.",
    ["juridico"], ["adesao", "ata", "compra", "direta", "precos"]),
  p("F11", "Como corrigir edital já publicado?",
    "Registrar a ocorrência pertinente e fazer nova pré-publicação quando aplicável.",
    ["juridico"], ["edital", "publicado", "corrigir", "pre", "publicacao", "ocorrencia"]),
  p("F12", "PDF assinado foi rejeitado. O que conferir?",
    "Conferir a pesquisa textual do PDF e o ateste digital ICP-Brasil. Persistindo, encaminhar o PDF ao suporte.",
    ["juridico", "ti_erp"], ["pdf", "assinado", "rejeitado", "pesquisa", "textual", "icp", "brasil", "limite"]),
  p("F13", "O que entra na carga inicial de Pessoal?",
    "Para os órgãos que entraram em 2025: quadro em 31/12/2024 e movimentos desde janeiro de 2025.",
    ["rh", "responsavel_modulo"], ["carga", "inicial", "pessoal", "quadro", "movimentos", "folha"]),
  p("F14", "Quando enviar parecer de ingresso?",
    "A orientação citou 60 dias do exercício para efetivo e da vigência para temporário, com regras distintas de bloqueio.",
    ["rh", "controlador"], ["parecer", "ingresso", "efetivo", "temporario", "prazo", "60", "dias"]),
  p("F15", "Como registrar cessão?",
    "Na origem, registrar o início pelo tipo 9; no destino, o recebimento pelo tipo 5. Informar início e fim e conferir o ônus.",
    ["rh"], ["cessao", "ceder", "cedido", "origem", "destino", "onus", "tipo"]),
];

export interface EtapaFluxo {
  ordem: number;
  etapa: string;
  papeis: Papel[];
  descricao: string;
}

export const ETAPAS_FLUXO: EtapaFluxo[] = [
  { ordem: 1, etapa: "Remessa", papeis: ["contador", "rh", "juridico", "ti_erp", "responsavel_modulo"], descricao: "O setor do módulo gera e transmite a remessa pelo ERP; corrigir inconsistências impeditivas." },
  { ordem: 2, etapa: "Ratificação do módulo", papeis: ["responsavel_modulo"], descricao: "O responsável do módulo ratifica a competência da sua UG." },
  { ordem: 3, etapa: "Ratificação geral", papeis: ["controlador"], descricao: "O controlador geral do Executivo faz a ratificação geral, consolidando também a Câmara." },
  { ordem: 4, etapa: "Assinaturas", papeis: ["gestor", "controlador", "contador"], descricao: "Assinantes com perfil e mandato cadastrados no e-CJUR assinam os eventos." },
  { ordem: 5, etapa: "Ofício e envio final", papeis: ["gestor"], descricao: "Com questionários, notas, pareceres e assinaturas em ordem, o ofício aparece para o gestor atual e o envio final é feito." },
];
