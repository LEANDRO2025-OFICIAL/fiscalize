// Montagem da demonstração pública (/demonstracao): um caso fictício único percorre o ciclo inteiro.
// Função pura: sem banco, sem rede, sem relógio. As entradas (o que o servidor digitaria) são fictícias e
// ficam declaradas aqui; todo número exibido na tela sai dos motores reais de packages/domain e da função
// de hash que a trilha de auditoria usa em produção.
import {
  calcularMedicao, calcularVencimentos, validarDesignacao, validarExecucao,
  aditivos, agenda, atas, conciliacaoPncp, fiscalizacao, fornecedores, gestao, monitorTce, notificacao,
  pagamentos, planejamento, prorrogacao, recebimentoTermo, sancoes,
  cronograma, diario, encerramento, garantia, imr, portaria, risco,
} from "@contratacao/domain";
import { demo as demoPlanejamento } from "@contratacao/domain/src/planejamento/demo";
import { jsonCanonico } from "@contratacao/audit";
import { calcularHashEvento, verificarCadeiaEventos, VERSAO_HASH_ATUAL, type EventoVerificavel } from "@contratacao/db/hash-cadeia";
import { formatarData, formatarMoeda } from "./formatar";

export type Tom = "neutro" | "primario" | "sucesso" | "alerta" | "erro";

export interface Destaque { rotulo: string; valor: string; detalhe?: string; tom: Tom }
export interface Celula { texto: string; tom?: Tom }
export interface TabelaDemo {
  titulo: string;
  colunas: { rotulo: string; alinhar?: "direita" }[];
  linhas: Celula[][];
  nota?: string;
}
export interface EtapaDemo {
  id: string;
  ordem: number;
  /** "ciclo": as cinco etapas do processo; "gestao": módulos de gestão do contrato e do órgão. */
  bloco: "ciclo" | "gestao";
  titulo: string;
  resumo: string;
  /** O que o servidor faz nesta etapa. */
  servidor: string[];
  /** Saídas dos motores. */
  destaques: Destaque[];
  tabelas: TabelaDemo[];
  /** Alertas e pendências emitidos pelos motores, no texto original. */
  alertas: string[];
  /** Funções de packages/domain executadas nesta etapa. */
  motores: string[];
  fundamento: string[];
}
export interface CartaoGestaoDemo {
  id: string;
  titulo: string;
  resumo: string;
  exemplo: string;
  detalhe?: string;
  visual?:
    | { tipo: "portaria"; trecho: string }
    | { tipo: "matriz"; linhas: risco.CelulaMapa[][] }
    | { tipo: "curva"; pontos: cronograma.PontoCurvaS[]; competenciaAtual: string };
}
export interface EventoTrilha {
  sequencia: number;
  etapa: string;
  tipo: string;
  entidade: string;
  descricao: string;
  criadoEm: string;
  hashAnterior: string | null;
  hash: string;
}
export interface Demonstracao {
  aviso: string;
  orgao: string;
  objeto: string;
  resumo: Destaque[];
  etapas: EtapaDemo[];
  gestaoContrato: { dataBase: string; objeto: string; cartoes: CartaoGestaoDemo[] };
  pagamentos: CartaoGestaoDemo;
  atasRegistro: ReturnType<typeof montarAtasDemonstracao>;
  trilha: {
    eventos: EventoTrilha[];
    integra: boolean;
    /** Mesma cadeia com um único valor alterado depois de gravado: a verificação aponta onde quebrou. */
    adulteracao: { sequenciaAlterada: number; descricao: string; detectada: boolean; falhaEm: number | null };
    algoritmo: string;
  };
  notaRevisao: string;
}

export const AVISO_DEMONSTRACAO = "Dados fictícios para demonstração";

// ---------------------------------------------------------------------------------------------------
// Entradas fictícias do caso (o que o servidor informaria). Nenhuma delas é resultado de cálculo.
// ---------------------------------------------------------------------------------------------------
const CASO = {
  orgao: "Prefeitura Exemplo",
  organizacaoId: "00000000-0000-4000-8000-000000000001",
  itemPcaId: "PCA-005",
  // Fatores declarados pela unidade na matriz de risco (escala de 1 a 5).
  fatoresDeclarados: { dependencia: 3, historico: 3 } as const,
  // Resultado fictício da disputa: lote de microcomputadores e monitores.
  contrato: {
    id: "CT-DEMO-1",
    numero: "012/2027",
    ano: 2027,
    fornecedor: "Fornecedor Exemplo Ltda (fictícia)",
    identificadorFornecedor: "00000000000000",
    dataAssinatura: "2027-03-15",
    itens: [
      { itemId: "Microcomputador desktop corporativo", quantidade: 60, valorUnitario: 3650 },
      { itemId: "Monitor 21,5 polegadas", quantidade: 60, valorUnitario: 760 },
    ],
  },
  designacao: {
    portaria: "Portaria fictícia nº 000/2027",
    tentativaInvalida: "2027-03-10",
    dataInicio: "2027-03-18",
  },
  hojeContratacao: "2027-03-18",
  // Primeira entrega: metade do lote previsto; o fornecedor faturou dois monitores além do previsto.
  medicao: {
    id: "MED-DEMO-1",
    data: "2027-04-28",
    itens: [
      { itemId: "Microcomputador desktop corporativo", quantidadePrevista: 30, quantidadeExecutada: 30 },
      { itemId: "Monitor 21,5 polegadas", quantidadePrevista: 30, quantidadeExecutada: 32 },
    ],
  },
  hojeFiscalizacao: "2027-05-10",
  janelaVencimentosDias: 30,
  obrigacoes: [
    { id: "OBR-1", tipo: "Apresentação da garantia contratual", prazoDias: 30 as number | null, dataLimite: null as string | null, criadoEm: "2027-03-15" },
    { id: "OBR-2", tipo: "Entrega da segunda parcela do lote", prazoDias: null, dataLimite: "2027-05-30", criadoEm: "2027-03-15" },
    { id: "OBR-3", tipo: "Fim da vigência do contrato", prazoDias: null, dataLimite: "2028-03-14", criadoEm: "2027-03-15" },
  ],
  // Publicação no PNCP com o valor digitado com dois algarismos trocados.
  pncp: { dataPublicacao: "2027-03-29", valorPublicado: 246600 },
  determinacoes: [
    { id: "det-1", tipo: "determinacao" as const, texto: "Comprovar a designação formal do fiscal e a correção do valor do contrato publicado.", dataCiencia: "2027-04-20", prazoDias: 30, uteis: false, status: "em_andamento" as const, evidencias: [] as string[] },
    { id: "det-2", tipo: "determinacao" as const, texto: "Apresentar plano de ação para o recebimento da segunda parcela.", dataCiencia: "2027-04-26", prazoDias: 15, uteis: true, status: "pendente" as const, evidencias: [] as string[] },
    { id: "det-3", tipo: "recomendacao" as const, texto: "Padronizar o modelo de termo de referência de equipamentos.", dataCiencia: "2027-03-22", prazoDias: 45, uteis: false, status: "cumprida" as const, evidencias: ["Modelo padronizado anexado (fictício)"] },
  ],
} as const;

// Entradas fictícias dos módulos de gestão (aditivos, prorrogação, sanção, agenda, fornecedores, minutas).
// A data-base é a mesma da fiscalização (CASO.hojeFiscalizacao). Nenhuma delas é resultado de cálculo.
const MODULOS = {
  aditivos: [
    { id: "AD-1", tipo: "acrescimo", valor: 52920, data: "2027-04-05", descricao: "Acréscimo de 1º aditivo (fictício)" },
    { id: "AD-2", tipo: "acrescimo", valor: 18522, data: "2027-05-10", descricao: "Acréscimo de 2º aditivo (fictício)" },
  ],
  // Contrato contínuo fictício, de outro fornecedor, para o limite decenal.
  continuo: {
    id: "CT-DEMO-2", numero: "004/2017", objeto: "Serviço de limpeza predial (fictício)", fornecedor: "Fornecedor Beta Ltda (fictícia)",
    dataInicio: "2017-08-01", dataFimAtual: "2027-07-31", novaDataFimPedida: "2028-07-31",
  },
  sancao: {
    intimacao: "2027-05-10",
    feriadoFicticio: "2027-05-20",
    multas: [
      { rotulo: "Multa de R$ 100.000,00 por atraso na entrega", valor: 100000 },
      { rotulo: "Multa de R$ 500,00 por atraso na entrega", valor: 500 },
      { rotulo: "Multa de R$ 5.000,00 por atraso na entrega", valor: 5000 },
    ],
    impedimentoMeses: 48,
    inidoneidadeMeses: 24,
  },
  agenda: {
    ocorrencia: { id: "OC-1", titulo: "Regularizar o atraso na entrega da segunda parcela", data: "2027-05-17" },
    agora: "2027-05-10T12:00:00.000Z",
  },
  fornecedores: [
    { id: "CT-DEMO-5", nome: "Fornecedor Exemplo Ltda (fictícia)", cnpj: "00000000000000", valor: 180000 },
    { id: "CT-DEMO-2", nome: "Fornecedor Beta Ltda (fictícia)", cnpj: "00000000000002", valor: 520000 },
    { id: "CT-DEMO-6", nome: "Fornecedor Gama Ltda (fictícia)", cnpj: "00000000000003", valor: 210000 },
    { id: "CT-DEMO-7", nome: "Fornecedor Delta Ltda (fictícia)", cnpj: "00000000000004", valor: 95400 },
  ],
  licitacao: { numero: "Pregão 004/2027 (fictício)", dataAbertura: "2027-02-10" },
} as const;

const OBRA = {
  contrato: {
    id: "CT-DEMO-OBRA", numero: "031/2027", objeto: "Construção de um almoxarifado",
    dataAssinatura: "2027-03-01", dataFim: "2027-06-25", valorGlobal: "100000",
  },
  contratada: { nome: "Construtora Exemplo (fictícia)", identificador: "00000000000000" },
  equipe: {
    gestor: { nome: "Gestor Exemplo" },
    fiscalTecnico: { nome: "Fiscal Técnico Exemplo" },
    fiscalAdministrativo: { nome: "Fiscal Administrativo Exemplo" },
    suplentes: [{ nome: "Suplente Exemplo" }],
  },
  garantia: { modalidade: "seguro_garantia", valor: 5000, inicio: "2027-03-01", vencimento: "2027-05-25", situacao: "vigente" },
  indicadores: [
    { peso: 3, percentualAtendido: 85, faixas: [{ ate_percentual_atendido: 90, fator: 0.8 }, { ate_percentual_atendido: 100, fator: 1 }] },
    { peso: 1, percentualAtendido: 100, faixas: [{ ate_percentual_atendido: 100, fator: 1 }] },
  ],
  medicaoEmAnalise: { competencia: "2027-05", situacao: "submetida", valorLiquido: "10000" },
  riscos: [
    { descricao: "Atraso na entrega de materiais", probabilidade: 4, impacto: 5, situacao: "aberto" },
    { descricao: "Interrupção por chuva", probabilidade: 3, impacto: 3, situacao: "mitigado" },
  ],
  previsoes: [
    { competencia: "2027-03", percentualFisicoPrevisto: "10", valorPrevisto: "10000" },
    { competencia: "2027-04", percentualFisicoPrevisto: "30", valorPrevisto: "30000" },
    { competencia: "2027-05", percentualFisicoPrevisto: "45", valorPrevisto: "45000" },
    { competencia: "2027-06", percentualFisicoPrevisto: "15", valorPrevisto: "15000" },
  ],
  medicoes: [
    { competencia: "2027-03", situacao: "aprovada", valorLiquido: "9000", valorGlosa: 200 },
    { competencia: "2027-04", situacao: "aprovada", valorLiquido: "24000", valorGlosa: 100 },
    { competencia: "2027-05", situacao: "aprovada", valorLiquido: "18000", valorGlosa: 300 },
  ],
  ocorrencias: [{ status: "aberta" }, { status: "encerrada" }],
  diario: [
    { data: "2027-04-30", clima: "bom", efetivoProprio: 5, efetivoTerceiros: 4 },
    { data: "2027-05-04", clima: "bom", efetivoProprio: 5, efetivoTerceiros: 3 },
    { data: "2027-05-05", clima: "chuva_leve", efetivoProprio: 4, efetivoTerceiros: 2 },
    { data: "2027-05-06", clima: "impraticavel", efetivoProprio: 1, efetivoTerceiros: 0 },
    { data: "2027-05-07", clima: "bom", efetivoProprio: 6, efetivoTerceiros: 3 },
  ],
} as const;

const INSUMOS_ETP = {
  requisitos: "Equipamentos novos, com garantia do fabricante de 36 meses e assistência técnica no município.",
  levantamentoMercado: "Comparadas a compra, a locação e a contratação como serviço; a compra apresentou o menor custo total no período.",
  solucao: "Aquisição de microcomputadores, monitores e notebooks com entrega parcelada e instalação pela equipe própria.",
  parcelamento: "Adjudicação por lote: equipamentos de mesa em um lote e notebooks em outro, para ampliar a disputa.",
  resultados: "Redução das paradas por falha de equipamento e do tempo de atendimento ao cidadão.",
  providencias: "Adequação dos pontos de rede e definição do descarte dos equipamentos substituídos.",
  contratacoesCorrelatas: "Licenças de software de escritório, contratadas em processo próprio.",
  viabilidade: "A contratação é viável e adequada ao atendimento da necessidade descrita.",
  // Impactos ambientais ficam de propósito sem conteúdo: o motor exige preencher ou justificar.
};

const INSUMOS_TR = {
  objeto: "Aquisição de microcomputadores e monitores para as unidades administrativas.",
  prazoVigencia: "12 meses",
  prorrogacao: "não se aplica a fornecimento com entrega definida",
  modeloExecucao: "Entrega em duas parcelas no almoxarifado central, com conferência item a item.",
  modeloGestao: "Fiscal designado por portaria, com registro de ocorrências e de recebimentos no sistema.",
  medicaoPagamento: "Pagamento por parcela entregue e aceita, limitado às quantidades previstas.",
  selecaoFornecedor: "Disputa pelo menor preço por lote.",
  adequacaoOrcamentaria: "Despesa prevista na lei orçamentária do exercício (dotação fictícia).",
};

// ---------------------------------------------------------------------------------------------------
// Rótulos e formatação
// ---------------------------------------------------------------------------------------------------
const ROTULO_PCA: Record<planejamento.SituacaoPca, { texto: string; tom: Tom }> = {
  atrasado: { texto: "Atrasado", tom: "erro" },
  atencao: { texto: "Atenção", tom: "alerta" },
  no_prazo: { texto: "No prazo", tom: "sucesso" },
  iniciado: { texto: "Processo iniciado", tom: "primario" },
};
const ROTULO_RISCO: Record<planejamento.ClasseRisco, { texto: string; tom: Tom }> = {
  alto: { texto: "Alto", tom: "erro" },
  medio: { texto: "Médio", tom: "alerta" },
  baixo: { texto: "Baixo", tom: "sucesso" },
};
const ROTULO_FONTE: Record<planejamento.TipoFonte, string> = {
  painel_precos: "Painel de preços",
  contratacao_similar: "Contratação similar",
  midia_especializada: "Mídia especializada",
  fornecedor: "Pesquisa com fornecedor",
  nota_fiscal: "Nota fiscal eletrônica",
};
const ROTULO_EXCLUSAO: Record<planejamento.Excluida["motivo"], string> = {
  vencida: "Excluída: fora da validade",
  outlier_acima: "Excluída: muito acima das demais",
  outlier_abaixo: "Excluída: muito abaixo das demais",
};
const ROTULO_VENCIMENTO = { vencido: { texto: "Vencido", tom: "erro" }, a_vencer: { texto: "A vencer", tom: "alerta" }, em_dias: { texto: "Em dia", tom: "sucesso" } } as const;
const ROTULO_FAIXA: Record<monitorTce.Faixa, { texto: string; tom: Tom }> = {
  vencida: { texto: "Vencida", tom: "erro" },
  critica: { texto: "Crítica", tom: "erro" },
  atencao: { texto: "Atenção", tom: "alerta" },
  ok: { texto: "No prazo", tom: "sucesso" },
  sem_prazo: { texto: "Sem prazo", tom: "neutro" },
  concluida: { texto: "Concluída", tom: "sucesso" },
};
const ROTULO_SEVERIDADE: Record<conciliacaoPncp.Severidade, { texto: string; tom: Tom }> = {
  alta: { texto: "Alta", tom: "erro" },
  media: { texto: "Média", tom: "alerta" },
  baixa: { texto: "Baixa", tom: "neutro" },
};
const MOTIVO_DESIGNACAO: Record<string, string> = {
  "papel nao autorizado": "quem registra não tem perfil para designar",
  "portaria obrigatoria": "falta o número da portaria",
  "inicio anterior a assinatura": "início anterior à assinatura do contrato",
  "fim anterior ao inicio": "fim anterior ao início",
};

const moeda = formatarMoeda;
const centavos = (reais: number) => Math.round(reais * 100);
const percentual = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const numero = (v: number, casas = 2) => v.toLocaleString("pt-BR", { maximumFractionDigits: casas });
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
// As fontes do demo trazem um identificador de fornecedor zerado entre parênteses; a tela não precisa dele.
const semIdentificador = (fonte: string) => fonte.replace(/\s*\([\d./-]+\)\s*$/, "");
const ROTULO_LIMITE: Record<aditivos.SituacaoLimite, { texto: string; tom: Tom }> = {
  ok: { texto: "Dentro do limite", tom: "sucesso" },
  atencao: { texto: "Atenção: próximo do limite", tom: "alerta" },
  excedido: { texto: "Limite excedido", tom: "erro" },
};
const ROTULO_JANELA: Record<prorrogacao.JanelaProrrogacao, { texto: string; tom: Tom }> = {
  antecipada: { texto: "Antecipada", tom: "sucesso" },
  planejar: { texto: "Planejar", tom: "alerta" },
  urgente: { texto: "Urgente", tom: "erro" },
  vencido: { texto: "Vencido", tom: "erro" },
};
const ROTULO_SITUACAO_PRAZO: Record<agenda.SituacaoPrazo, { texto: string; tom: Tom }> = {
  marco: { texto: "Marco", tom: "neutro" },
  vencido: { texto: "Vencido", tom: "erro" },
  hoje: { texto: "Vence hoje", tom: "erro" },
  "7dias": { texto: "Em até 7 dias", tom: "alerta" },
  "30dias": { texto: "Em até 30 dias", tom: "primario" },
  futuro: { texto: "Mais de 30 dias", tom: "neutro" },
};
const ROTULO_ORIGEM: Record<agenda.OrigemPrazo, string> = {
  aditivo: "Aditivo",
  ata_vigencia: "Vigência de ata",
  ata_consumo: "Consumo de ata",
  contrato: "Contrato", obrigacao: "Obrigação", determinacao: "Determinação", pca: "Plano anual", ocorrencia: "Ocorrência", penalidade: "Penalidade", garantia: "Garantia", reajuste: "Reajuste",
};
const ROTULO_HHI: Record<fornecedores.FaixaHHI, { texto: string; tom: Tom }> = {
  baixa: { texto: "baixa", tom: "sucesso" },
  moderada: { texto: "moderada", tom: "alerta" },
  alta: { texto: "alta", tom: "erro" },
};
const c = (texto: string, tom?: Tom): Celula => (tom ? { texto, tom } : { texto });

/** Executa um motor que falha fechado e devolve a mensagem em vez de propagar o erro. */
function tentar(fn: () => unknown): { ok: true } | { ok: false; motivo: string } {
  try {
    fn();
    return { ok: true };
  } catch (e) {
    return { ok: false, motivo: e instanceof Error ? e.message : String(e) };
  }
}

function montarAtasDemonstracao() {
  const hoje = CASO.hojeFiscalizacao;
  const registros = [
    { numero: "DEMO-01/2027", objeto: "Materiais de expediente", vigenciaFim: "2027-12-31", quantidadeConsumida: "45", eventos: [{ tipo: "cancelamento", prorrogadaAte: null }] as const },
    { numero: "DEMO-02/2027", objeto: "Materiais para manutenção", vigenciaFim: "2027-06-01", quantidadeConsumida: "0", eventos: [{ tipo: "prorrogacao", prorrogadaAte: "2027-06-09" }] as const },
  ];
  return registros.map(({ quantidadeConsumida, eventos, ...ata }) => {
    const efetiva = atas.situacaoEfetiva({ prorrogadaAte: null, situacao: "ativa" }, eventos);
    return {
      ...ata, ...efetiva,
      vigencia: atas.vigencia({ ...ata, ...efetiva }, hoje),
      indicadores: atas.calcularAta([{ unidade: "un", quantidadeRegistrada: "100", quantidadeConsumida, valorUnitarioCentavos: "2500" }]),
    };
  });
}

function demonstrarPagamentos(): CartaoGestaoDemo {
  const fonteRecurso = "Recursos próprios";
  const categoria = "bens";
  const [grupo] = pagamentos.montarFila([
    { id: "NF-102", fonteRecurso, categoria, exigivelEm: new Date("2027-05-02T12:00Z"), pagoEm: null },
    { id: "NF-101", fonteRecurso, categoria, exigivelEm: new Date("2027-04-01T12:00Z"), pagoEm: null },
  ], new Date(`${CASO.hojeFiscalizacao}T12:00Z`));
  const primeira = grupo!.itens[0]!;
  return {
    id: "pagamentos", titulo: "Ordem cronológica de pagamentos",
    resumo: "Organiza as notas fiscais atestadas de medições aprovadas por fonte de recurso e categoria.",
    exemplo: `${primeira.id} é a primeira de ${grupo!.itens.length} na fila de ${fonteRecurso.toLowerCase()}, na categoria ${pagamentos.categorias[categoria].toLowerCase()}.`,
    detalhe: primeira.emAlerta ? "A primeira nota fiscal está há mais de 30 dias sem pagamento. Para pagar a segunda antes dela, registre o motivo." : "Pagamentos fora da ordem exigem justificativa.",
  };
}

function montarGestaoContrato(): Demonstracao["gestaoContrato"] {
  const dataBase = CASO.hojeFiscalizacao;
  const competenciaAtual = dataBase.slice(0, 7);
  const { contrato, contratada, equipe } = OBRA;
  const minuta = portaria.montarPortariaDesignacao({ contrato, contratada, ...equipe, suplentes: [...equipe.suplentes] });
  const designacao = minuta.secoes.find((secao) => secao.titulo === "Designação");
  const apolice = garantia.validarGarantia(OBRA.garantia);
  const plano = cronograma.validarCronograma(OBRA.previsoes, contrato.valorGlobal);
  const mes = diario.resumirMes(OBRA.diario, competenciaAtual);
  if (!designacao || !apolice.ok || !plano.ok || !mes) throw new Error("Dados da obra de demonstração inválidos");

  const situacaoGarantia = garantia.situacaoGarantia(OBRA.garantia, dataBase);
  const diasGarantia = garantia.diasParaVencer(apolice.vencimento, dataBase);
  const cobertura = garantia.percentualSobreValorGlobal(apolice.valorCentavos, contrato.valorGlobal);
  const valorMedidoEmAnalise = Number(OBRA.medicaoEmAnalise.valorLiquido);
  const sugestao = imr.sugestaoImr(OBRA.indicadores, centavos(valorMedidoEmAnalise));
  const riscoPrincipal = OBRA.riscos[0];
  const { probabilidade, impacto } = riscoPrincipal;
  const pontos = cronograma.compararCronograma(plano.previsoes, [...OBRA.medicoes, OBRA.medicaoEmAnalise], contrato.valorGlobal);
  const acumulado = pontos.find((ponto) => ponto.competencia === competenciaAtual);
  if (!acumulado) throw new Error("Competência da demonstração ausente no cronograma");

  const checklist = encerramento.checklistEncerramento({
    valorGlobal: contrato.valorGlobal, medicoes: [...OBRA.medicoes, OBRA.medicaoEmAnalise], recebimentos: [],
    obrigacoesPendentes: 0, ocorrencias: OBRA.ocorrencias, penalidades: [],
    garantias: [OBRA.garantia], determinacoes: [],
  });
  const pendencias = checklist.filter((item) => item.situacao === "pendente");
  const [desempenho] = fornecedores.desempenhoFornecedor({
    contratos: [
      { id: contrato.id, fornecedorNome: contratada.nome, fornecedorCnpj: contratada.identificador, valorGlobal: contrato.valorGlobal },
      { id: "CT-DEMO-OBRA-ANTERIOR", fornecedorNome: contratada.nome, fornecedorCnpj: contratada.identificador, valorGlobal: 40000 },
    ],
    medicoes: OBRA.medicoes.map((m) => ({ contratoId: contrato.id, valorGlosa: m.valorGlosa })),
    apuracoes: OBRA.indicadores.map((indicador) => ({ ...indicador, contratoId: contrato.id, quantidade: 1 })),
    ocorrencias: [{ contratoId: contrato.id, quantidade: OBRA.ocorrencias.length }],
    penalidades: [], atrasos: [],
  });
  if (!desempenho || desempenho.fatorImr === null || cobertura === null) throw new Error("Indicadores da demonstração ausentes");

  return {
    dataBase,
    objeto: `${contrato.objeto} (contrato fictício nº ${contrato.numero})`,
    cartoes: [
      {
        id: "equipe-portaria", titulo: "Equipe de fiscalização e minuta de portaria",
        resumo: "Organiza gestor, fiscais e suplentes e preenche a minuta com as designações.",
        exemplo: `${minuta.secoes.length} seções geradas na minuta`,
        detalhe: portaria.RODAPE_PORTARIA,
        visual: { tipo: "portaria", trecho: designacao.texto },
      },
      {
        id: "garantia-contratual", titulo: "Garantia contratual",
        resumo: "Acompanha o valor e a vigência da garantia e sinaliza o vencimento.",
        exemplo: `Vencimento em ${diasGarantia} dias (${formatarData(apolice.vencimento)})${situacaoGarantia === "vence_em_breve" ? ". Alerta de vencimento" : ""}`,
        detalhe: `${garantia.ROTULO_MODALIDADE[apolice.modalidade]} de ${moeda(apolice.valorCentavos / 100)}, equivalente a ${percentual(cobertura)} do valor do contrato.`,
      },
      {
        id: "imr", titulo: "IMR e glosa sugerida",
        resumo: "Pondera os indicadores do Instrumento de Medição de Resultado e sugere uma glosa.",
        exemplo: `${moeda(sugestao.glosaCentavos / 100)} de glosa sugerida`,
        detalhe: `Fator de ${percentual(sugestao.fator * 100)} sobre uma medição de ${moeda(valorMedidoEmAnalise)}. A decisão é do gestor.`,
      },
      {
        id: "matriz-riscos", titulo: "Matriz de riscos 5×5",
        resumo: "Classifica os riscos da execução cruzando probabilidade e impacto.",
        exemplo: `${riscoPrincipal.descricao}: ${risco.ROTULO_NIVEL[risco.nivelRisco(probabilidade, impacto)]} (${probabilidade} × ${impacto} = ${risco.pontuacaoRisco(probabilidade, impacto)})`,
        visual: { tipo: "matriz", linhas: risco.mapaCalor([...OBRA.riscos]) },
      },
      {
        id: "cronograma", titulo: "Cronograma físico-financeiro",
        resumo: "Compara o plano mensal com os valores líquidos das medições aprovadas.",
        exemplo: `${moeda(acumulado.valorRealizadoAcumulado)} realizados de ${moeda(acumulado.valorPrevistoAcumulado)} previstos até maio`,
        detalhe: `Avanço físico estimado de ${percentual(acumulado.fisicoRealizadoAcumulado)}, ante ${percentual(acumulado.fisicoPrevistoAcumulado)} previstos.`,
        visual: { tipo: "curva", pontos, competenciaAtual },
      },
      {
        id: "checklist-encerramento", titulo: "Checklist de encerramento",
        resumo: "Reúne o que precisa ser conferido antes de encerrar o contrato.",
        exemplo: `${pendencias.length} de ${checklist.length} itens pendentes`,
        detalhe: `A conferir: ${pendencias.map((item) => item.rotulo.toLocaleLowerCase("pt-BR")).join(", ")}.`,
      },
      {
        id: "desempenho-fornecedor", titulo: "Desempenho por fornecedor",
        resumo: "Consolida o histórico do fornecedor, com contratos, IMR, glosas e ocorrências.",
        exemplo: `${plural(desempenho.contratos, "contrato", "contratos")}, ${percentual(desempenho.fatorImr * 100)} de IMR e ${moeda(desempenho.glosasCentavos / 100)} em glosas registradas`,
        detalhe: `${fornecedores.AVISO_DESEMPENHO}.`,
      },
      {
        id: "diario-obra", titulo: "Diário de obra",
        resumo: "Registra clima, efetivo, serviços, ocorrências e equipamentos e resume o mês.",
        exemplo: `Maio: ${plural(mes.diasRegistrados, "dia registrado", "dias registrados")}, ${plural(mes.diasImpraticaveis, "dia impraticável", "dias impraticáveis")}`,
        detalhe: `Efetivo médio de ${numero(mes.efetivoMedio)} pessoas por dia registrado, entre equipe própria e terceiros.`,
      },
    ],
  };
}

// ---------------------------------------------------------------------------------------------------
// Montagem
// ---------------------------------------------------------------------------------------------------
export function montarDemonstracao(): Demonstracao {
  const hojePlanejamento = demoPlanejamento.hoje;
  const registros: Array<{ etapa: string; tipo: string; entidade: string; entidadeId: string; descricao: string; criadoEm: string; payload: Record<string, unknown> }> = [];
  const registrar = (etapa: string, tipo: string, entidade: string, entidadeId: string, descricao: string, criadoEm: string, payload: Record<string, unknown>) =>
    registros.push({ etapa, tipo, entidade, entidadeId, descricao, criadoEm: `${criadoEm}T12:00:00.000Z`, payload });

  // ----- 1. Planejamento ---------------------------------------------------------------------------
  const pca = planejamento.riscoInexecucaoPca(demoPlanejamento.pca, hojePlanejamento);
  const matriz = pca.itens.map((a) => ({
    ...a,
    risco: planejamento.calcularRisco({
      criticidade: planejamento.valorParaCriticidade(a.item.valorEstimado),
      dependencia: CASO.fatoresDeclarados.dependencia,
      historico: CASO.fatoresDeclarados.historico,
      folga: planejamento.folgaParaEscala(Math.max(a.diasParaPrevista, 0)),
    }),
  }));
  const doCaso = matriz.find((m) => m.item.id === CASO.itemPcaId);
  if (!doCaso) throw new Error("item do caso ausente no PCA de demonstração");
  const emAlerta = matriz.filter((m) => m.situacao === "atrasado" || m.situacao === "atencao").length;
  registrar("Planejamento", "criacao", "pca", "PCA-2027", "Plano de contratações anual carregado", hojePlanejamento, {
    itens: pca.itens.length, valorTotal: pca.valorTotal, valorEmRisco: pca.valorEmRisco,
  });

  const etapaPlanejamento: EtapaDemo = {
    id: "planejamento",
    ordem: 1,
    bloco: "ciclo",
    titulo: "Planejamento",
    resumo: "O plano de contratações anual vira uma fila priorizada: o que está atrasado, o que precisa começar agora e o que pode esperar.",
    servidor: [
      "Cadastra ou importa os itens do plano de contratações anual.",
      "Informa, para cada item, a data prevista e se o processo já começou.",
      "Declara os fatores da matriz de risco que dependem de julgamento (dependência e histórico).",
    ],
    destaques: [
      { rotulo: "Valor do plano", valor: moeda(pca.valorTotal), detalhe: plural(pca.itens.length, "item", "itens"), tom: "primario" },
      { rotulo: "Valor em risco de não contratar", valor: percentual(pca.percentualValorEmRisco), detalhe: `${moeda(pca.valorEmRisco)} em ${plural(emAlerta, "item", "itens")}`, tom: "erro" },
      { rotulo: "Item do caso", valor: ROTULO_PCA[doCaso.situacao].texto, detalhe: `${doCaso.diasParaPrevista} dias até a data prevista`, tom: ROTULO_PCA[doCaso.situacao].tom },
      { rotulo: "Risco do item do caso", valor: `${ROTULO_RISCO[doCaso.risco.classe].texto} (${numero(doCaso.risco.score)})`, detalhe: "criticidade × dependência × histórico ÷ folga", tom: ROTULO_RISCO[doCaso.risco.classe].tom },
    ],
    tabelas: [{
      titulo: `Fila do plano em ${formatarData(hojePlanejamento)}`,
      colunas: [{ rotulo: "Item" }, { rotulo: "Valor estimado", alinhar: "direita" }, { rotulo: "Data prevista" }, { rotulo: "Dias", alinhar: "direita" }, { rotulo: "Situação" }, { rotulo: "Risco" }],
      linhas: matriz.map((m) => [
        c(m.item.id === CASO.itemPcaId ? `${m.item.descricao} (item do caso)` : m.item.descricao),
        c(moeda(m.item.valorEstimado)),
        c(formatarData(m.item.dataPrevista)),
        c(String(m.diasParaPrevista)),
        c(ROTULO_PCA[m.situacao].texto, ROTULO_PCA[m.situacao].tom),
        c(`${ROTULO_RISCO[m.risco.classe].texto} (${numero(m.risco.score)})`, ROTULO_RISCO[m.risco.classe].tom),
      ]),
      nota: `Atenção: item sem processo iniciado a até ${planejamento.JANELA_ATENCAO_DIAS} dias da data prevista (parâmetro configurável).`,
    }],
    alertas: [pca.aviso],
    motores: ["planejamento.riscoInexecucaoPca", "planejamento.calcularRisco", "planejamento.valorParaCriticidade", "planejamento.folgaParaEscala"],
    fundamento: [
      "Lei 14.133/2021, art. 18, caput: a fase preparatória é caracterizada pelo planejamento e deve se compatibilizar com o plano de contratações anual de que trata o art. 12, VII, sempre que elaborado, e com as leis orçamentárias.",
      "Lei 14.133/2021, art. 18, X: análise dos riscos que possam comprometer o sucesso da licitação e a boa execução contratual.",
    ],
  };

  // ----- 2. Fase preparatória ----------------------------------------------------------------------
  const dfd = demoPlanejamento.dfd;
  const pendenciasDfd = planejamento.validarDfd(dfd);
  const precos = planejamento.analisarPrecos(demoPlanejamento.cotacoes, { hoje: hojePlanejamento });
  const etp = planejamento.gerarEtp(dfd, { ...INSUMOS_ETP, precos });
  const tr = planejamento.gerarTr(etp, { ...INSUMOS_TR, precos });
  const itemPesquisado = dfd.itens[0];
  if (!itemPesquisado || precos.estimativa === null) throw new Error("pesquisa de preços de demonstração sem estimativa");
  const estimativaItem = precos.estimativa * itemPesquisado.quantidade;
  const bloqueantes = (ps: planejamento.Pendencia[]) => ps.filter((p) => p.bloqueante).length;
  const etpPreenchidas = etp.secoes.filter((s) => !s.pendente).length;
  const trPreenchidas = tr.secoes.filter((s) => !s.pendente).length;
  registrar("Fase preparatória", "criacao", "dfd", dfd.id, "Documento de formalização da demanda validado", "2026-12-03", {
    pendencias: pendenciasDfd.length, bloqueantes: bloqueantes(pendenciasDfd),
  });
  registrar("Fase preparatória", "criacao", "pesquisa_precos", dfd.id, "Pesquisa de preços apurada", "2026-12-04", {
    metodo: precos.metodo, estimativa: precos.estimativa, consideradas: precos.consideradas.length, excluidas: precos.excluidas.length,
  });
  registrar("Fase preparatória", "criacao", "etp", dfd.id, "Minutas do estudo técnico preliminar e do termo de referência geradas", "2026-12-09", {
    etpSecoes: etp.secoes.length, etpPendencias: etp.pendencias.length, trAlineas: tr.secoes.length, trPendencias: tr.pendencias.length,
  });

  const etapaPreparatoria: EtapaDemo = {
    id: "fase-preparatoria",
    ordem: 2,
    bloco: "ciclo",
    titulo: "Fase preparatória",
    resumo: "A demanda entra, a pesquisa de preços é apurada com critério explícito e as minutas do estudo técnico e do termo de referência saem com as pendências apontadas.",
    servidor: [
      "Preenche o documento de formalização da demanda da unidade requisitante.",
      "Lança as cotações coletadas, com a fonte e a data de cada uma.",
      "Completa os campos de julgamento técnico e revisa as minutas antes de assinar.",
    ],
    destaques: [
      { rotulo: "Demanda", valor: bloqueantes(pendenciasDfd) === 0 ? "Sem bloqueio" : plural(bloqueantes(pendenciasDfd), "bloqueio", "bloqueios"), detalhe: plural(pendenciasDfd.length, "pendência apontada", "pendências apontadas"), tom: bloqueantes(pendenciasDfd) === 0 ? "sucesso" : "erro" },
      { rotulo: `Preço de referência (${precos.metodo})`, valor: moeda(precos.estimativa), detalhe: `${plural(precos.consideradas.length, "cotação considerada", "cotações consideradas")}, ${plural(precos.excluidas.length, "excluída", "excluídas")}`, tom: "primario" },
      { rotulo: `Estimativa: ${itemPesquisado.quantidade} ${itemPesquisado.unidade}s`, valor: moeda(estimativaItem), detalhe: `Coeficiente de variação ${percentual(precos.coeficienteVariacao ?? 0)}`, tom: "neutro" },
      { rotulo: "Estudo técnico preliminar", valor: `${etpPreenchidas} de ${etp.secoes.length} seções`, detalhe: `${plural(bloqueantes(etp.pendencias), "pendência bloqueante", "pendências bloqueantes")}`, tom: bloqueantes(etp.pendencias) === 0 ? "sucesso" : "alerta" },
      { rotulo: "Termo de referência", valor: `${trPreenchidas} de ${tr.secoes.length} alíneas`, detalhe: `${plural(tr.pendencias.length, "pendência", "pendências")}`, tom: tr.pendencias.length === 0 ? "sucesso" : "alerta" },
    ],
    tabelas: [
      {
        titulo: `Pesquisa de preços: ${itemPesquisado.descricao}`,
        colunas: [{ rotulo: "Fonte" }, { rotulo: "Parâmetro" }, { rotulo: "Data" }, { rotulo: "Valor unitário", alinhar: "direita" }, { rotulo: "Tratamento" }],
        linhas: demoPlanejamento.cotacoes.map((cot) => {
          const exc = precos.excluidas.find((e) => e.cotacao === cot);
          return [
            c(semIdentificador(cot.fonte)),
            c(ROTULO_FONTE[cot.tipo]),
            c(formatarData(cot.data)),
            c(moeda(cot.valor)),
            exc ? c(`${ROTULO_EXCLUSAO[exc.motivo]}. ${exc.detalhe}`, "alerta") : c("Considerada", "sucesso"),
          ];
        }),
        nota: precos.criterios,
      },
      {
        titulo: "Estudo técnico preliminar: elementos",
        colunas: [{ rotulo: "Inciso" }, { rotulo: "Elemento" }, { rotulo: "Exigência" }, { rotulo: "Situação" }],
        linhas: etp.secoes.map((s) => [
          c(s.id),
          c(s.titulo),
          c(s.obrigatoria ? "Obrigatório" : "Preencher ou justificar"),
          s.pendente ? c("Pendente", "alerta") : c("Preenchido", "sucesso"),
        ]),
      },
    ],
    alertas: [
      ...pendenciasDfd.map((p) => `Demanda: ${p.mensagem}`),
      ...precos.alertas.map((a) => `Preços: ${a}`),
      ...etp.pendencias.filter((p) => p.campo.startsWith("ETP.") && p.campo !== "ETP.VI").map((p) => `Estudo técnico: ${p.mensagem}`),
      etp.aviso,
    ],
    motores: ["planejamento.validarDfd", "planejamento.analisarPrecos", "planejamento.gerarEtp", "planejamento.gerarTr"],
    fundamento: [
      "Lei 14.133/2021, art. 18, I e II: necessidade fundamentada em estudo técnico preliminar e objeto definido por termo de referência.",
      "Lei 14.133/2021, art. 18, §1º e §2º: elementos do estudo técnico preliminar; devem constar ao menos os dos incisos I, IV, VI, VIII e XIII, com justificativa para os demais que não forem contemplados.",
      "Lei 14.133/2021, art. 23, caput e §1º: valor estimado compatível com o mercado, apurado pelos parâmetros dos incisos I a V (painel de preços, contratações similares, mídia especializada, pesquisa direta com no mínimo 3 fornecedores e base de notas fiscais eletrônicas).",
      "Lei 14.133/2021, art. 6º, XXIII, alíneas a a j: conteúdo do termo de referência.",
    ],
  };

  // ----- 3. Contratação ----------------------------------------------------------------------------
  const ct = CASO.contrato;
  const valorContrato = ct.itens.reduce((s, i) => s + i.quantidade * i.valorUnitario, 0);
  const precoContratado = ct.itens[0].valorUnitario;
  const diferencaReferencia = ((precos.estimativa - precoContratado) / precos.estimativa) * 100;
  const contratoBase = { id: ct.id, numero: ct.numero, objeto: INSUMOS_TR.objeto, situacao: "vigente", dataAssinatura: ct.dataAssinatura };
  const antesDaDesignacao = calcularVencimentos({
    hoje: CASO.hojeContratacao, diasJanela: CASO.janelaVencimentosDias, obrigacoes: [],
    contratos: [{ ...contratoBase, fiscalId: null, designadoEm: null }],
  });
  const semFiscal = antesDaDesignacao.semFiscal[0];
  const designacaoBase = { papel: "administrador", dataFim: null, dataAssinaturaContrato: ct.dataAssinatura, portaria: CASO.designacao.portaria };
  const designacaoRecusada = validarDesignacao({ ...designacaoBase, dataInicio: CASO.designacao.tentativaInvalida });
  const designacaoAceita = validarDesignacao({ ...designacaoBase, dataInicio: CASO.designacao.dataInicio });
  const depoisDaDesignacao = calcularVencimentos({
    hoje: CASO.hojeContratacao, diasJanela: CASO.janelaVencimentosDias, obrigacoes: [],
    contratos: [{ ...contratoBase, fiscalId: "fiscal-demo", designadoEm: CASO.designacao.dataInicio }],
  });
  const contextoExecucao = { valorGlobalContratoCentavos: centavos(valorContrato), empenhoConfirmadoCentavos: 0 };
  const empenho = validarExecucao({ tipo: "empenho", valor: centavos(valorContrato), data: CASO.hojeContratacao }, contextoExecucao);
  const empenhoExcedente = tentar(() =>
    validarExecucao({ tipo: "empenho", valor: 1, data: CASO.hojeContratacao }, { ...contextoExecucao, empenhoConfirmadoCentavos: empenho.valor }));
  registrar("Contratação", "criacao", "contrato", ct.id, `Contrato ${ct.numero} cadastrado`, ct.dataAssinatura, { numero: ct.numero, valorGlobal: valorContrato, dataAssinatura: ct.dataAssinatura });
  registrar("Contratação", "designacao", "contrato", ct.id, "Fiscal designado por portaria", CASO.designacao.dataInicio, { portaria: CASO.designacao.portaria, dataInicio: CASO.designacao.dataInicio, valida: designacaoAceita.ok });
  registrar("Contratação", "criacao", "execucao", ct.id, "Empenho registrado", CASO.hojeContratacao, { tipo: empenho.tipo, valorCentavos: empenho.valor });

  const etapaContratacao: EtapaDemo = {
    id: "contratacao",
    ordem: 3,
    bloco: "ciclo",
    titulo: "Contratação",
    resumo: "O contrato nasce com os itens e preços da disputa. O sistema confere a designação do fiscal e impede empenho acima do valor contratado.",
    servidor: [
      "Cadastra o contrato com os itens, as quantidades e os preços unitários vencedores.",
      "Registra a portaria que designa o fiscal.",
      "Lança o empenho que dá cobertura orçamentária à despesa.",
    ],
    destaques: [
      { rotulo: `Contrato ${ct.numero}`, valor: moeda(valorContrato), detalhe: `Assinado em ${formatarData(ct.dataAssinatura)}`, tom: "primario" },
      { rotulo: "Preço contratado × referência", valor: `${percentual(Math.abs(diferencaReferencia))} ${diferencaReferencia >= 0 ? "abaixo" : "acima"}`, detalhe: `${moeda(precoContratado)} contra ${moeda(precos.estimativa)} por unidade`, tom: diferencaReferencia >= 0 ? "sucesso" : "alerta" },
      { rotulo: "Contrato sem fiscal", valor: semFiscal ? plural(semFiscal.diasSemDesignacao, "dia", "dias") : "Não", detalhe: `Depois da portaria: ${plural(depoisDaDesignacao.semFiscal.length, "contrato sem fiscal", "contratos sem fiscal")}`, tom: semFiscal ? "alerta" : "sucesso" },
      { rotulo: "Saldo a empenhar", valor: moeda((contextoExecucao.valorGlobalContratoCentavos - empenho.valor) / 100), detalhe: `Empenhado: ${moeda(empenho.valor / 100)}`, tom: "neutro" },
    ],
    tabelas: [
      {
        titulo: "Itens do contrato",
        colunas: [{ rotulo: "Item" }, { rotulo: "Quantidade", alinhar: "direita" }, { rotulo: "Valor unitário", alinhar: "direita" }, { rotulo: "Total", alinhar: "direita" }],
        linhas: ct.itens.map((i) => [c(i.itemId), c(String(i.quantidade)), c(moeda(i.valorUnitario)), c(moeda(i.quantidade * i.valorUnitario))]),
      },
      {
        titulo: "Conferências automáticas",
        colunas: [{ rotulo: "Tentativa" }, { rotulo: "Resposta do sistema" }],
        linhas: [
          [c(`Designar fiscal com início em ${formatarData(CASO.designacao.tentativaInvalida)}`), designacaoRecusada.ok ? c("Aceita", "sucesso") : c(`Recusada: ${MOTIVO_DESIGNACAO[designacaoRecusada.motivo ?? ""] ?? designacaoRecusada.motivo}`, "erro")],
          [c(`Designar fiscal com início em ${formatarData(CASO.designacao.dataInicio)}`), designacaoAceita.ok ? c("Aceita", "sucesso") : c(`Recusada: ${MOTIVO_DESIGNACAO[designacaoAceita.motivo ?? ""] ?? designacaoAceita.motivo}`, "erro")],
          [c(`Empenhar ${moeda(empenho.valor / 100)}`), c("Aceito: dentro do valor do contrato", "sucesso")],
          [c("Empenhar mais um centavo depois disso"), empenhoExcedente.ok ? c("Aceito", "sucesso") : c("Recusado: excede o saldo disponível no contrato", "erro")],
        ],
      },
    ],
    alertas: [],
    motores: ["calcularVencimentos (contratos sem fiscal)", "validarDesignacao", "validarExecucao (empenho)"],
    fundamento: [
      "Lei 14.133/2021, art. 18, III e VI: a fase preparatória define as condições de execução e pagamento, as garantias exigidas e as condições de recebimento, e elabora a minuta de contrato quando necessária.",
      "Lei 14.133/2021, art. 6º, XXIII, alínea f: o termo de referência traz o modelo de gestão do contrato; a designação formal do fiscal é o que põe esse modelo em prática.",
    ],
  };

  // ----- 4. Fiscalização ---------------------------------------------------------------------------
  const precoDoItem = (itemId: string) => {
    const item = ct.itens.find((i) => i.itemId === itemId);
    if (!item) throw new Error(`item fora do contrato: ${itemId}`);
    return item.valorUnitario;
  };
  const itensMedidos = CASO.medicao.itens.map((i) => ({ ...i, valorUnitario: precoDoItem(i.itemId) }));
  const medicao = calcularMedicao(itensMedidos);
  const contextoComEmpenho = { ...contextoExecucao, empenhoConfirmadoCentavos: empenho.valor };
  const liquidacaoPeloBruto = tentar(() => validarExecucao(
    { tipo: "liquidacao", valor: centavos(medicao.valorBruto), data: CASO.medicao.data, medicaoId: CASO.medicao.id, valorLiquidoMedicao: centavos(medicao.valorLiquido) }, contextoComEmpenho));
  const liquidacao = validarExecucao(
    { tipo: "liquidacao", valor: centavos(medicao.valorLiquido), data: CASO.medicao.data, medicaoId: CASO.medicao.id, valorLiquidoMedicao: centavos(medicao.valorLiquido) }, contextoComEmpenho);
  const pagamentoSemLiquidacao = tentar(() => validarExecucao({ tipo: "pagamento", valor: liquidacao.valor, data: CASO.hojeFiscalizacao }, contextoComEmpenho));
  const pagamento = validarExecucao({ tipo: "pagamento", valor: liquidacao.valor, data: CASO.hojeFiscalizacao, liquidacaoConfirmada: true }, contextoComEmpenho);
  const vencimentos = calcularVencimentos({
    hoje: CASO.hojeFiscalizacao, diasJanela: CASO.janelaVencimentosDias,
    obrigacoes: CASO.obrigacoes.map((o) => ({ ...o, contratoId: ct.id, contratoNumero: ct.numero, obrigacaoTipo: o.tipo })),
    contratos: [{ ...contratoBase, fiscalId: "fiscal-demo", designadoEm: CASO.designacao.dataInicio }],
  });
  const prazos = [...vencimentos.vencidos, ...vencimentos.aVencer];
  const emDia = CASO.obrigacoes.length - prazos.length;
  registrar("Fiscalização", "medicao", "medicao", CASO.medicao.id, "Medição da primeira entrega apurada", CASO.medicao.data, { ...medicao });
  registrar("Fiscalização", "criacao", "execucao", ct.id, "Liquidação e pagamento registrados", CASO.hojeFiscalizacao, { liquidacaoCentavos: liquidacao.valor, pagamentoCentavos: pagamento.valor, medicaoId: CASO.medicao.id });

  const etapaFiscalizacao: EtapaDemo = {
    id: "fiscalizacao",
    ordem: 4,
    bloco: "ciclo",
    titulo: "Fiscalização",
    resumo: "O fiscal atesta o que foi entregue. O que passa do previsto é glosado, a liquidação fica limitada ao valor aceito e os prazos do contrato viram alerta antes de vencer.",
    servidor: [
      "Confere a entrega e lança as quantidades recebidas de cada item, com as evidências.",
      "Registra a liquidação e o pagamento a partir da medição aprovada.",
      "Acompanha os prazos do contrato no painel de vencimentos.",
    ],
    destaques: [
      { rotulo: "Valor bruto medido", valor: moeda(medicao.valorBruto), detalhe: `Medição de ${formatarData(CASO.medicao.data)}`, tom: "neutro" },
      { rotulo: "Glosa", valor: moeda(medicao.valorGlosa), detalhe: plural(medicao.itensGlosados.length, "item acima do previsto", "itens acima do previsto"), tom: medicao.valorGlosa > 0 ? "alerta" : "sucesso" },
      { rotulo: "Valor líquido a liquidar", valor: moeda(medicao.valorLiquido), detalhe: `Pago: ${moeda(pagamento.valor / 100)}`, tom: "sucesso" },
      { rotulo: "Prazos do contrato", valor: `${plural(vencimentos.vencidos.length, "vencido", "vencidos")}, ${vencimentos.aVencer.length} a vencer`, detalhe: `${plural(emDia, "prazo em dia", "prazos em dia")}; janela de ${CASO.janelaVencimentosDias} dias`, tom: vencimentos.vencidos.length > 0 ? "erro" : "sucesso" },
    ],
    tabelas: [
      {
        titulo: "Memória de cálculo da medição",
        colunas: [{ rotulo: "Item" }, { rotulo: "Previsto", alinhar: "direita" }, { rotulo: "Entregue", alinhar: "direita" }, { rotulo: "Valor unitário", alinhar: "direita" }, { rotulo: "Tratamento" }],
        linhas: itensMedidos.map((i) => [
          c(i.itemId), c(String(i.quantidadePrevista)), c(String(i.quantidadeExecutada)), c(moeda(i.valorUnitario)),
          medicao.itensGlosados.includes(i.itemId) ? c(`Glosa de ${i.quantidadeExecutada - i.quantidadePrevista} un. acima do previsto`, "alerta") : c("Sem glosa", "sucesso"),
        ]),
      },
      {
        titulo: "Conferências automáticas",
        colunas: [{ rotulo: "Tentativa" }, { rotulo: "Resposta do sistema" }],
        linhas: [
          [c(`Liquidar pelo valor bruto (${moeda(medicao.valorBruto)})`), liquidacaoPeloBruto.ok ? c("Aceita", "sucesso") : c("Recusada: excede o valor líquido da medição", "erro")],
          [c(`Liquidar pelo valor líquido (${moeda(liquidacao.valor / 100)})`), c("Aceita: vinculada à medição aprovada", "sucesso")],
          [c("Pagar sem liquidação confirmada"), pagamentoSemLiquidacao.ok ? c("Aceito", "sucesso") : c("Recusado: exige liquidação prévia confirmada", "erro")],
          [c(`Pagar ${moeda(pagamento.valor / 100)} depois da liquidação`), c("Aceito", "sucesso")],
        ],
      },
      {
        titulo: `Prazos em ${formatarData(CASO.hojeFiscalizacao)}`,
        colunas: [{ rotulo: "Obrigação" }, { rotulo: "Data limite" }, { rotulo: "Dias", alinhar: "direita" }, { rotulo: "Situação" }],
        linhas: prazos.map((p) => {
          const r = ROTULO_VENCIMENTO[p.status === "vencido" ? "vencido" : "a_vencer"];
          return [c(p.tipo), c(formatarData(p.dataLimite)), c(String(p.diasRestantes)), c(r.texto, r.tom)];
        }),
      },
    ],
    alertas: [],
    motores: ["calcularMedicao", "validarExecucao (liquidação e pagamento)", "calcularVencimentos"],
    fundamento: [
      "Lei 14.133/2021, art. 6º, XXIII, alíneas e, f e g: o termo de referência define o modelo de execução do objeto, o modelo de gestão do contrato e os critérios de medição e de pagamento que o fiscal aplica.",
      "Lei 14.133/2021, art. 18, III: condições de execução, pagamento, garantias e recebimento definidas na fase preparatória.",
      "A fiscalização em si (acompanhar a execução, registrar ocorrências, atestar o recebimento) é descrita aqui pela função; os demais dispositivos aplicáveis devem ser conferidos pelo órgão.",
    ],
  };

  // ----- 5. Transparência e controle ---------------------------------------------------------------
  const erp: conciliacaoPncp.RegistroErp = {
    numeroContrato: ct.numero, ano: ct.ano, cnpjFornecedor: ct.identificadorFornecedor, fornecedor: ct.fornecedor,
    objeto: INSUMOS_TR.objeto, valor: valorContrato, dataAssinatura: ct.dataAssinatura, modalidade: "licitacao",
  };
  const publicado: conciliacaoPncp.RegistroPncp = {
    numeroControlePNCP: "demonstracao-000001/2027", numeroContratoEmpenho: ct.numero, anoContrato: ct.ano, niFornecedor: ct.identificadorFornecedor,
    nomeRazaoSocialFornecedor: ct.fornecedor, objetoContrato: INSUMOS_TR.objeto, valorGlobal: CASO.pncp.valorPublicado,
    dataAssinatura: ct.dataAssinatura, dataPublicacaoPncp: CASO.pncp.dataPublicacao,
  };
  const conciliacao = conciliacaoPncp.conciliar([erp], [publicado], { hoje: CASO.hojeFiscalizacao });
  const casado = conciliacao.casados[0];
  if (!casado) throw new Error("contrato de demonstração não foi casado com a publicação");
  const determinacoes: monitorTce.Determinacao[] = CASO.determinacoes.map((d, i) => ({
    id: d.id, tribunal: "OUTRO", processo: `Processo fictício ${i + 1}`, deliberacao: `Decisão fictícia ${i + 1}`,
    dataCiencia: d.dataCiencia, prazoDias: d.prazoDias, prazoEmDiasUteis: d.uteis, tipo: d.tipo, texto: d.texto,
    responsavel: dfd.unidadeRequisitante, status: d.status, evidencias: [...d.evidencias],
  }));
  const painel = monitorTce.painel(determinacoes, CASO.hojeFiscalizacao);
  const plano = monitorTce.planoDeAcao(determinacoes, CASO.hojeFiscalizacao);
  const abertas = plano.length;
  registrar("Transparência e controle", "criacao", "conciliacao_pncp", ct.id, "Publicação conferida com o cadastro do órgão", CASO.hojeFiscalizacao, {
    conformidade: conciliacao.resumo.percentualConformidade, divergencias: casado.divergencias.length, prazoLimite: casado.prazoLimite, diasUteisAtraso: casado.diasUteisAtraso,
  });
  registrar("Transparência e controle", "alteracao", "determinacao", "det-3", "Recomendação marcada como cumprida, com evidência", CASO.hojeFiscalizacao, {
    percentualCumprido: painel.percentualCumprido, abertas, evidencias: CASO.determinacoes[2].evidencias.length,
  });

  const etapaControle: EtapaDemo = {
    id: "transparencia-e-controle",
    ordem: 5,
    bloco: "ciclo",
    titulo: "Transparência e controle",
    resumo: "O que foi publicado é conferido com o que o órgão tem registrado, e as determinações do controle externo ganham prazo, responsável e plano de ação.",
    servidor: [
      "Importa a planilha de contratos do sistema de gestão do órgão.",
      "Cadastra as determinações e recomendações recebidas, com a data de ciência e o prazo.",
      "Anexa a evidência de cumprimento de cada item.",
    ],
    destaques: [
      { rotulo: "Publicação × cadastro do órgão", valor: plural(casado.divergencias.length, "divergência", "divergências"), detalhe: casado.tipoCasamento === "exato" ? "Contrato localizado pelo número e pelo fornecedor" : "Contrato localizado por aproximação", tom: casado.divergencias.length === 0 ? "sucesso" : "erro" },
      { rotulo: "Prazo de divulgação", valor: casado.diasUteisAtraso === 0 ? "Cumprido" : `${plural(casado.diasUteisAtraso, "dia útil", "dias úteis")} de atraso`, detalhe: `Limite calculado: ${formatarData(casado.prazoLimite)} (${conciliacaoPncp.PRAZO_DIAS_UTEIS.licitacao} dias úteis)`, tom: casado.diasUteisAtraso === 0 ? "sucesso" : "erro" },
      { rotulo: "Determinações em aberto", valor: String(abertas), detalhe: `${painel.porFaixa.critica} em faixa crítica, ${painel.porFaixa.vencida} vencidas`, tom: painel.porFaixa.critica + painel.porFaixa.vencida > 0 ? "erro" : "alerta" },
      { rotulo: "Cumprimento", valor: percentual(painel.percentualCumprido), detalhe: plural(painel.porFaixa.concluida, "item concluído", "itens concluídos"), tom: "primario" },
    ],
    tabelas: [
      {
        titulo: "Cadastro do órgão × publicação no PNCP",
        colunas: [{ rotulo: "Campo" }, { rotulo: "Cadastro do órgão" }, { rotulo: "Publicado" }, { rotulo: "Severidade" }],
        linhas: casado.divergencias.map((d) => [c(d.campo === "valor" ? "Valor do contrato" : d.campo), c(d.erp), c(d.pncp), c(ROTULO_SEVERIDADE[d.severidade].texto, ROTULO_SEVERIDADE[d.severidade].tom)]),
        nota: conciliacao.nota,
      },
      {
        titulo: `Plano de ação em ${formatarData(CASO.hojeFiscalizacao)}`,
        colunas: [{ rotulo: "Ordem", alinhar: "direita" }, { rotulo: "O que fazer" }, { rotulo: "Responsável" }, { rotulo: "Até quando" }, { rotulo: "Faixa" }],
        linhas: plano.map((l) => [c(String(l.ordem)), c(l.oQue), c(l.quem), c(/^\d{4}-/.test(l.ateQuando) ? formatarData(l.ateQuando) : l.ateQuando), c(ROTULO_FAIXA[l.faixa].texto, ROTULO_FAIXA[l.faixa].tom)]),
        nota: monitorTce.NOTA_REVISAO,
      },
    ],
    alertas: casado.divergencias.map((d) => d.mensagem),
    motores: ["conciliacaoPncp.conciliar", "conciliacaoPncp.prazoLimitePncp", "monitorTce.painel", "monitorTce.planoDeAcao"],
    fundamento: [
      "A conferência compara o contrato registrado pelo órgão com o que consta no Portal Nacional de Contratações Públicas e calcula o prazo de divulgação a partir da data de assinatura. O prazo é parâmetro do motor e deve ser conferido pelo órgão.",
      "O acompanhamento das determinações conta o prazo a partir da data de ciência informada, em dias corridos ou úteis, e ordena o plano de ação pelo que vence primeiro.",
      "Lei 14.133/2021, art. 18, X: os sinais desta etapa alimentam a análise de riscos das próximas contratações.",
    ],
  };


  // ----- 6. Controle de aditivos -------------------------------------------------------------------
  const [ad1, ad2] = MODULOS.aditivos;
  const entradaAditivos = (lista: readonly { tipo: string; valor: number }[], reforma = false) =>
    aditivos.calcularLimiteAlteracoes({ valorInicial: valorContrato, aditivos: lista.map((a) => ({ tipo: a.tipo, valor: a.valor })), reforma });
  const limiteApos1 = entradaAditivos([ad1]);
  const limiteApos2 = entradaAditivos([ad1, ad2]);
  const limiteReforma = entradaAditivos([ad1, ad2], true);
  const alertaAditivo = aditivos.textoAlertaExcedido(limiteApos2);
  registrar("Controle de aditivos", "alteracao", "contrato", ct.id, "Segundo aditivo registrado; limite de acréscimos excedido", MODULOS.aditivos[1].data, {
    acrescimos: limiteApos2.acrescimos, percAcrescimo: limiteApos2.percAcrescimo, situacao: limiteApos2.situacaoAcrescimo,
  });
  const linhaLimite = (rotulo: string, r: aditivos.ResultadoLimite): Celula[] => [
    c(rotulo), c(moeda(r.acrescimos)), c(percentual(r.percAcrescimo)), c(`${r.limiteAcrescimo}%`), c(moeda(r.saldoAcrescimo)),
    c(ROTULO_LIMITE[r.situacaoAcrescimo].texto, ROTULO_LIMITE[r.situacaoAcrescimo].tom),
  ];

  const etapaAditivos: EtapaDemo = {
    id: "aditivos",
    ordem: 6,
    bloco: "gestao",
    titulo: "Controle de aditivos",
    resumo: "Cada aditivo de acréscimo é somado ao anterior e comparado com o valor inicial do contrato. Ao passar do limite, o sistema registra e avisa o gestor.",
    servidor: [
      "Cadastra o aditivo com o tipo (acréscimo, redução, prazo) e o valor.",
      "Informa se o objeto é reforma de edifício ou de equipamento, o que muda o limite de acréscimo.",
      "Decide o que fazer com o alerta: a decisão é do gestor, o sistema não bloqueia.",
    ],
    destaques: [
      { rotulo: "Valor inicial do contrato", valor: moeda(valorContrato), detalhe: `Contrato ${ct.numero}`, tom: "neutro" },
      { rotulo: "Acréscimos acumulados", valor: moeda(limiteApos2.acrescimos), detalhe: plural(MODULOS.aditivos.length, "aditivo de acréscimo", "aditivos de acréscimo"), tom: "primario" },
      { rotulo: "Percentual sobre o valor inicial", valor: percentual(limiteApos2.percAcrescimo), detalhe: `Limite de ${limiteApos2.limiteAcrescimo}%`, tom: ROTULO_LIMITE[limiteApos2.situacaoAcrescimo].tom },
      { rotulo: "Situação", valor: ROTULO_LIMITE[limiteApos2.situacaoAcrescimo].texto, detalhe: `Saldo: ${moeda(limiteApos2.saldoAcrescimo)}`, tom: ROTULO_LIMITE[limiteApos2.situacaoAcrescimo].tom },
    ],
    tabelas: [
      {
        titulo: "Aditivos do contrato",
        colunas: [{ rotulo: "Aditivo" }, { rotulo: "Data" }, { rotulo: "Tipo" }, { rotulo: "Valor", alinhar: "direita" }],
        linhas: MODULOS.aditivos.map((a) => [c(a.id), c(formatarData(a.data)), c("Acréscimo"), c(moeda(a.valor))]),
        nota: "Prazo e acerto de texto não entram na conta: só acréscimos e reduções de valor contam para o limite.",
      },
      {
        titulo: "Limite de acréscimos sobre o valor inicial",
        colunas: [{ rotulo: "Cenário" }, { rotulo: "Acréscimos", alinhar: "direita" }, { rotulo: "Percentual", alinhar: "direita" }, { rotulo: "Limite", alinhar: "direita" }, { rotulo: "Saldo", alinhar: "direita" }, { rotulo: "Situação" }],
        linhas: [
          linhaLimite(`Só o ${ad1.id}`, limiteApos1),
          linhaLimite(`${ad1.id} e ${ad2.id}`, limiteApos2),
          linhaLimite(`${ad1.id} e ${ad2.id}, se fosse reforma de edifício ou de equipamento`, limiteReforma),
        ],
      },
    ],
    alertas: alertaAditivo ? [alertaAditivo] : [],
    motores: ["aditivos.calcularLimiteAlteracoes", "aditivos.textoAlertaExcedido"],
    fundamento: [
      "Lei 14.133/2021, art. 125: nas alterações unilaterais, o contratado é obrigado a aceitar acréscimos ou supressões de até 25% do valor inicial atualizado do contrato e, no caso de reforma de edifício ou de equipamento, de até 50% para os acréscimos.",
    ],
  };

  // ----- 7. Prorrogação de contrato contínuo -------------------------------------------------------
  const cont = MODULOS.continuo;
  const prorrogacaoPedida = prorrogacao.avaliarProrrogacao({ dataInicio: cont.dataInicio, dataFimAtual: cont.dataFimAtual, novaDataFim: cont.novaDataFimPedida, continuo: true, hoje: CASO.hojeFiscalizacao });
  const prorrogacaoMaxima = prorrogacao.avaliarProrrogacao({ dataInicio: cont.dataInicio, dataFimAtual: cont.dataFimAtual, novaDataFim: prorrogacaoPedida.novaDataFimMaxima, continuo: true, hoje: CASO.hojeFiscalizacao });
  const prorrogacaoFornecimento = prorrogacao.avaliarProrrogacao({ dataInicio: ct.dataAssinatura, dataFimAtual: CASO.obrigacoes[2].dataLimite, novaDataFim: "2029-03-14", continuo: false, hoje: CASO.hojeFiscalizacao });
  registrar("Prorrogação de contrato contínuo", "alteracao", "contrato", cont.id, "Pedido de prorrogação avaliado contra o limite decenal", CASO.hojeFiscalizacao, {
    vigenciaTotalAnos: prorrogacaoPedida.vigenciaTotalAnos, limiteDecenal: prorrogacaoPedida.limiteDecenal, excedeDecenal: prorrogacaoPedida.excedeDecenal, janela: prorrogacaoPedida.janela,
  });
  const linhaProrrogacao = (rotulo: string, r: prorrogacao.ResultadoProrrogacao, nova: string): Celula[] => [
    c(rotulo), c(formatarData(nova)), c(`${numero(r.vigenciaTotalAnos)} anos`),
    r.excedeDecenal ? c("Passa de 10 anos", "erro") : c("Dentro de 10 anos", "sucesso"),
    c(r.aviso ?? "Sem aviso", r.aviso ? "alerta" : "sucesso"),
  ];

  const etapaProrrogacao: EtapaDemo = {
    id: "prorrogacao",
    ordem: 7,
    bloco: "gestao",
    titulo: "Prorrogação de contrato contínuo",
    resumo: "Para serviço contínuo, o sistema calcula o último dia que cabe na vigência máxima de dez anos, avalia o pedido de prorrogação e lista o que o gestor precisa confirmar fora dele.",
    servidor: [
      "Informa o início da vigência, o fim atual e a nova data de fim pretendida.",
      "Marca se o contrato é de serviço ou fornecimento contínuo.",
      "Confirma cada requisito da lista; o sistema não atesta nada por conta própria.",
    ],
    destaques: [
      { rotulo: "Contrato contínuo", valor: cont.numero, detalhe: `${cont.objeto}; início em ${formatarData(cont.dataInicio)}`, tom: "neutro" },
      { rotulo: "Último dia da vigência decenal", valor: formatarData(prorrogacaoPedida.novaDataFimMaxima), detalhe: `Marco dos 10 anos: ${formatarData(prorrogacaoPedida.limiteDecenal)}`, tom: "primario" },
      { rotulo: "Pedido de prorrogação por 12 meses", valor: prorrogacaoPedida.excedeDecenal ? "Excede o limite" : "Cabe no limite", detalhe: `Vigência total de ${numero(prorrogacaoPedida.vigenciaTotalAnos)} anos até ${formatarData(cont.novaDataFimPedida)}`, tom: prorrogacaoPedida.excedeDecenal ? "erro" : "sucesso" },
      { rotulo: "Janela para decidir", valor: ROTULO_JANELA[prorrogacaoPedida.janela].texto, detalhe: `${plural(prorrogacaoPedida.diasParaFim, "dia", "dias")} para o fim da vigência atual`, tom: ROTULO_JANELA[prorrogacaoPedida.janela].tom },
    ],
    tabelas: [
      {
        titulo: "Avaliação de pedidos de prorrogação",
        colunas: [{ rotulo: "Pedido" }, { rotulo: "Nova data de fim" }, { rotulo: "Vigência total", alinhar: "direita" }, { rotulo: "Limite decenal" }, { rotulo: "Aviso do sistema" }],
        linhas: [
          linhaProrrogacao(`Contrato ${cont.numero}: mais 12 meses`, prorrogacaoPedida, cont.novaDataFimPedida),
          linhaProrrogacao(`Contrato ${cont.numero}: até o último dia permitido`, prorrogacaoMaxima, prorrogacaoPedida.novaDataFimMaxima),
          linhaProrrogacao(`Contrato ${ct.numero} (fornecimento com entrega definida): mais 12 meses`, prorrogacaoFornecimento, "2029-03-14"),
        ],
      },
      {
        titulo: "Requisitos a confirmar pelo gestor",
        colunas: [{ rotulo: "Requisito" }, { rotulo: "Origem" }],
        linhas: prorrogacaoPedida.requisitos.map((r) => [c(r.texto), c(r.fonte === "boa prática" ? "Boa prática" : "Art. 107 da Lei 14.133/2021", r.fonte === "boa prática" ? "neutro" : "primario")]),
        nota: "Apoio à decisão: o sistema lista os requisitos, mas quem os atesta é a autoridade competente.",
      },
    ],
    alertas: [
      ...(prorrogacaoPedida.excedeDecenal ? [`Contrato ${cont.numero}: a nova data de fim (${formatarData(cont.novaDataFimPedida)}) passa de ${formatarData(prorrogacaoPedida.novaDataFimMaxima)}, último dia da vigência máxima decenal.`] : []),
      ...(prorrogacaoFornecimento.aviso ? [`Contrato ${ct.numero}: ${prorrogacaoFornecimento.aviso}`] : []),
    ],
    motores: ["prorrogacao.avaliarProrrogacao", "prorrogacao.somarAnos", "prorrogacao.janelaPorDias"],
    fundamento: [
      "Lei 14.133/2021, art. 107: os contratos de serviços e fornecimentos contínuos podem ser prorrogados sucessivamente, respeitada a vigência máxima decenal, desde que haja previsão em edital e que a autoridade competente ateste que as condições e os preços permanecem vantajosos para a Administração.",
    ],
  };

  // ----- 8. Sanção ---------------------------------------------------------------------------------
  const sc = MODULOS.sancao;
  const resultadosMulta = sc.multas.map((m) => ({ ...m, resultado: sancoes.validarSancao({ tipo: "multa", valorMulta: m.valor, valorContrato }) }));
  const impedimento = sancoes.validarSancao({ tipo: "impedimento", valorContrato, prazoMeses: sc.impedimentoMeses });
  const inidoneidade = sancoes.validarSancao({ tipo: "inidoneidade", valorContrato, prazoMeses: sc.inidoneidadeMeses });
  const defesaSemFeriado = sancoes.prazoDefesaMulta(sc.intimacao);
  const defesaComFeriado = sancoes.prazoDefesaMulta(sc.intimacao, [sc.feriadoFicticio]);
  const multaForaDaFaixa = resultadosMulta[0]!;
  registrar("Sanção e prazo de defesa", "criacao", "penalidade", ct.id, "Multa conferida contra a faixa legal e prazo de defesa calculado", sc.intimacao, {
    valorMulta: multaForaDaFaixa.valor, ok: multaForaDaFaixa.resultado.ok, avisos: multaForaDaFaixa.resultado.avisos.length, prazoDefesa: defesaComFeriado.dataFinal,
  });

  const etapaSancao: EtapaDemo = {
    id: "sancoes",
    ordem: 8,
    bloco: "gestao",
    titulo: "Sanção e prazo de defesa",
    resumo: "Antes de aplicar uma penalidade, o sistema confere o valor ou o prazo contra os limites legais e calcula o último dia da defesa, em dias úteis e com os feriados do órgão.",
    servidor: [
      "Registra a penalidade em análise, com o valor da multa ou o prazo da sanção.",
      "Cadastra os feriados locais do órgão, que o calendário nacional não conhece.",
      "Intima o contratado e acompanha o prazo de defesa.",
    ],
    destaques: [
      { rotulo: "Multa proposta", valor: moeda(multaForaDaFaixa.valor), detalhe: `Contrato de ${moeda(valorContrato)}`, tom: "neutro" },
      { rotulo: "Conferência da faixa", valor: multaForaDaFaixa.resultado.ok ? "Dentro da faixa" : "Fora da faixa", detalhe: `${plural(multaForaDaFaixa.resultado.avisos.length, "aviso emitido", "avisos emitidos")}`, tom: multaForaDaFaixa.resultado.ok ? "sucesso" : "erro" },
      { rotulo: "Fim do prazo de defesa", valor: formatarData(defesaComFeriado.dataFinal), detalhe: `Intimação em ${formatarData(sc.intimacao)}; 15 dias úteis, com 1 feriado fictício`, tom: "primario" },
      { rotulo: "Sem o feriado cadastrado", valor: formatarData(defesaSemFeriado.dataFinal), detalhe: "O feriado empurra o prazo para o dia útil seguinte", tom: "alerta" },
    ],
    tabelas: [
      {
        titulo: "Conferência das sanções propostas",
        colunas: [{ rotulo: "Sanção" }, { rotulo: "Resposta do sistema" }],
        linhas: [
          ...resultadosMulta.map((m) => [c(m.rotulo), m.resultado.ok ? c("Dentro da faixa", "sucesso") : c(m.resultado.avisos.join(" "), "erro")]),
          [c(`Impedimento de licitar e contratar por ${sc.impedimentoMeses} meses`), impedimento.ok ? c("Dentro do prazo", "sucesso") : c(impedimento.avisos.join(" "), "erro")],
          [c(`Declaração de inidoneidade por ${sc.inidoneidadeMeses} meses`), inidoneidade.ok ? c("Dentro do prazo", "sucesso") : c(inidoneidade.avisos.join(" "), "erro")],
        ],
      },
      {
        titulo: "Prazo de defesa da multa",
        colunas: [{ rotulo: "Contagem" }, { rotulo: "Intimação" }, { rotulo: "Último dia da defesa" }, { rotulo: "Nota do sistema" }],
        linhas: [
          [c("Sem feriado cadastrado"), c(formatarData(sc.intimacao)), c(formatarData(defesaSemFeriado.dataFinal)), c(defesaSemFeriado.nota)],
          [c(`Com feriado fictício em ${formatarData(sc.feriadoFicticio)}`), c(formatarData(sc.intimacao)), c(formatarData(defesaComFeriado.dataFinal), "primario"), c(defesaComFeriado.nota)],
        ],
        nota: "Sábados, domingos e os feriados informados não contam; o primeiro dia contado é o dia útil seguinte à intimação.",
      },
    ],
    alertas: [...multaForaDaFaixa.resultado.avisos, ...impedimento.avisos, ...inidoneidade.avisos.slice(0, 1)],
    motores: ["sancoes.validarSancao", "sancoes.prazoDefesaMulta"],
    fundamento: [
      "Lei 14.133/2021, art. 156, §§3º a 6º: a multa fica entre 0,5% e 30% do valor do contrato; o impedimento de licitar e contratar tem prazo máximo de 3 anos; a declaração de inidoneidade tem prazo de 3 a 6 anos e é precedida de análise jurídica.",
      "Lei 14.133/2021, art. 157: na aplicação da multa é facultada a defesa do interessado no prazo de 15 dias úteis, contado da data da intimação.",
    ],
  };

  // ----- 9. Agenda e alertas -----------------------------------------------------------------------
  const ocorrenciaAgenda = MODULOS.agenda.ocorrencia;
  const href = (etapa: string) => `/demonstracao#${etapa}`;
  const det1 = CASO.determinacoes[0];
  const det2 = CASO.determinacoes[1];
  const itemPca004 = matriz.find((m) => m.item.id === "PCA-004");
  if (!itemPca004) throw new Error("item PCA-004 ausente no PCA de demonstração");
  const prazosAgenda: agenda.PrazoAgenda[] = [
    ...prazos.map((p) => ({ origem: "obrigacao" as const, id: p.obrigacaoId, titulo: p.tipo, data: p.dataLimite!, href: href("fiscalizacao"), contratoId: ct.id })),
    { origem: "contrato", id: ct.id, titulo: `Fim da vigência do contrato ${ct.numero}`, data: CASO.obrigacoes[2].dataLimite, href: href("contratacao"), contratoId: ct.id },
    { origem: "contrato", id: cont.id, titulo: `Fim da vigência atual do contrato ${cont.numero}`, data: cont.dataFimAtual, href: href("prorrogacao"), contratoId: cont.id },
    { origem: "determinacao", id: det1.id, titulo: det1.texto, data: monitorTce.somarDias(det1.dataCiencia, det1.prazoDias), href: href("transparencia-e-controle") },
    { origem: "determinacao", id: det2.id, titulo: det2.texto, data: monitorTce.somarDiasUteis(det2.dataCiencia, det2.prazoDias), href: href("transparencia-e-controle") },
    { origem: "pca", id: itemPca004.item.id, titulo: itemPca004.item.descricao, data: itemPca004.item.dataPrevista, href: href("planejamento") },
    { origem: "ocorrencia", id: ocorrenciaAgenda.id, titulo: ocorrenciaAgenda.titulo, data: ocorrenciaAgenda.data, href: href("fiscalizacao"), contratoId: ct.id },
    { origem: "penalidade", id: "PEN-1", titulo: "Fim do prazo de defesa da multa", data: defesaComFeriado.dataFinal, href: href("sancoes"), contratoId: ct.id },
  ];
  const consolidados = agenda.consolidarPrazos(prazosAgenda, CASO.hojeFiscalizacao);
  const ics = agenda.gerarIcs(prazosAgenda, new Date(MODULOS.agenda.agora));
  const eventosIcs = ics.split("\r\n").filter((l) => l === "BEGIN:VEVENT").length;
  const contagem = (s: agenda.SituacaoPrazo) => consolidados.filter((p) => p.situacao === s).length;
  registrar("Agenda e alertas", "criacao", "agenda", ct.id, "Prazos de todas as origens consolidados em uma agenda", CASO.hojeFiscalizacao, {
    prazos: consolidados.length, vencidos: contagem("vencido"), em7dias: contagem("7dias"), em30dias: contagem("30dias"), futuros: contagem("futuro"), eventosIcs,
  });

  const etapaAgenda: EtapaDemo = {
    id: "agenda-e-alertas",
    ordem: 9,
    bloco: "gestao",
    titulo: "Agenda e alertas",
    resumo: "Obrigações, vigências, determinações, plano anual, ocorrências e penalidades caem numa só lista, ordenada por data e classificada pela distância até hoje.",
    servidor: [
      "Não digita prazos novos: a agenda junta os que já foram cadastrados nos outros módulos.",
      "Abre o prazo vencido ou próximo direto no módulo de origem.",
      "Exporta a agenda para o calendário pessoal em arquivo .ics.",
    ],
    destaques: [
      { rotulo: "Prazos consolidados", valor: String(consolidados.length), detalhe: `${plural(new Set(consolidados.map((p) => p.origem)).size, "origem", "origens")}; data-base ${formatarData(CASO.hojeFiscalizacao)}`, tom: "primario" },
      { rotulo: "Vencidos", valor: String(contagem("vencido")), detalhe: "Exigem providência imediata", tom: contagem("vencido") > 0 ? "erro" : "sucesso" },
      { rotulo: "Em até 7 dias", valor: String(contagem("7dias") + contagem("hoje")), detalhe: `${plural(contagem("30dias"), "prazo", "prazos")} entre 8 e 30 dias`, tom: "alerta" },
      { rotulo: "Arquivo de calendário", valor: plural(eventosIcs, "evento", "eventos"), detalhe: "Formato .ics, um evento por prazo", tom: "neutro" },
    ],
    tabelas: [{
      titulo: `Agenda de prazos em ${formatarData(CASO.hojeFiscalizacao)}`,
      colunas: [{ rotulo: "Prazo" }, { rotulo: "Origem" }, { rotulo: "Data" }, { rotulo: "Dias", alinhar: "direita" }, { rotulo: "Situação" }],
      linhas: consolidados.map((p) => [c(p.titulo), c(ROTULO_ORIGEM[p.origem]), c(formatarData(p.data)), c(String(p.diasRestantes)), c(ROTULO_SITUACAO_PRAZO[p.situacao].texto, ROTULO_SITUACAO_PRAZO[p.situacao].tom)]),
      nota: "Dias negativos indicam prazo vencido. As faixas são: vencido, hoje, até 7 dias, até 30 dias e mais de 30 dias.",
    }],
    alertas: consolidados.filter((p) => p.situacao === "vencido").map((p) => `Prazo vencido há ${plural(-p.diasRestantes, "dia", "dias")}: ${p.titulo} (${formatarData(p.data)}).`),
    motores: ["agenda.consolidarPrazos", "agenda.situacaoPorDias", "agenda.gerarIcs"],
    fundamento: [
      "A agenda não cria prazo: reúne os que cada módulo calculou (obrigações, determinações, vigência, defesa de penalidade) e classifica pela distância até a data-base.",
      "Os prazos legais já citados nas etapas anteriores continuam valendo; a agenda só os torna visíveis num lugar.",
    ],
  };

  // ----- 10. Concentração por fornecedor -----------------------------------------------------------
  const contratosForn = [
    { id: ct.id, fornecedorNome: ct.fornecedor, fornecedorCnpj: ct.identificadorFornecedor, valorGlobal: valorContrato },
    ...MODULOS.fornecedores.map((f) => ({ id: f.id, fornecedorNome: f.nome, fornecedorCnpj: f.cnpj, valorGlobal: f.valor })),
  ];
  const concentracao = fornecedores.consolidarPorFornecedor(
    contratosForn,
    MODULOS.aditivos.map((a) => ({ contratoId: ct.id, tipo: a.tipo, valor: a.valor })),
    [{ contratoId: ct.id, situacao: "aplicada" }],
    [{ contratoId: ct.id, status: "aberta" }],
  );
  const maior = concentracao.fornecedores[0]!;
  const acimaDoLimite = concentracao.fornecedores.filter((f) => f.alertaConcentracao);
  registrar("Concentração por fornecedor", "criacao", "fornecedores", CASO.organizacaoId, "Concentração de contratos por fornecedor apurada", CASO.hojeFiscalizacao, {
    fornecedores: concentracao.fornecedores.length, valorTotalCentavos: concentracao.valorTotalCentavos, indiceHHI: concentracao.indiceHHI, faixa: concentracao.faixa,
  });

  const etapaFornecedores: EtapaDemo = {
    id: "concentracao-fornecedores",
    ordem: 10,
    bloco: "gestao",
    titulo: "Concentração por fornecedor",
    resumo: "Os contratos do órgão são somados por fornecedor. O índice de Herfindahl-Hirschman (HHI) resume em um número o quanto o gasto está concentrado em poucas empresas.",
    servidor: [
      "Não digita nada: o painel parte dos contratos, aditivos, penalidades e ocorrências já cadastrados.",
      "Lê a participação de cada fornecedor e os sinais de execução ao lado.",
      "Usa o indicador no planejamento das próximas contratações.",
    ],
    destaques: [
      { rotulo: "Contratos analisados", valor: String(contratosForn.length), detalhe: `${plural(concentracao.fornecedores.length, "fornecedor", "fornecedores")}; ${moeda(concentracao.valorTotalCentavos / 100)} no total`, tom: "neutro" },
      { rotulo: "Índice HHI", valor: numero(concentracao.indiceHHI), detalhe: `Concentração ${ROTULO_HHI[concentracao.faixa].texto}`, tom: ROTULO_HHI[concentracao.faixa].tom },
      { rotulo: "Maior participação", valor: percentual(maior.participacaoPercentual), detalhe: semIdentificador(maior.nome), tom: maior.alertaConcentracao ? "alerta" : "neutro" },
      { rotulo: `Acima de ${fornecedores.LIMITE_ALERTA_PERCENTUAL}% do valor`, valor: plural(acimaDoLimite.length, "fornecedor", "fornecedores"), detalhe: "Sinal de atenção, não de irregularidade", tom: acimaDoLimite.length > 0 ? "alerta" : "sucesso" },
    ],
    tabelas: [{
      titulo: "Contratos por fornecedor",
      colunas: [{ rotulo: "Fornecedor" }, { rotulo: "Contratos", alinhar: "direita" }, { rotulo: "Valor", alinhar: "direita" }, { rotulo: "Participação", alinhar: "direita" }, { rotulo: "Aditivos", alinhar: "direita" }, { rotulo: "Penalidades", alinhar: "direita" }, { rotulo: "Ocorrências abertas", alinhar: "direita" }, { rotulo: "Alerta" }],
      linhas: concentracao.fornecedores.map((f) => [
        c(f.nome), c(String(f.contratos)), c(moeda(f.valorTotalCentavos / 100)), c(percentual(f.participacaoPercentual)),
        c(String(f.aditivos)), c(String(f.penalidades)), c(String(f.ocorrenciasAbertas)),
        f.alertaConcentracao ? c("Concentração", "alerta") : c("Sem alerta", "sucesso"),
      ]),
      nota: `Faixas do HHI no motor: abaixo de 1.500, baixa; de 1.500 a 2.500, moderada; acima de 2.500, alta.`,
    }],
    alertas: [fornecedores.AVISO_INDICADOR],
    motores: ["fornecedores.consolidarPorFornecedor", "fornecedores.faixaHHI"],
    fundamento: [
      "Indicador gerencial, sem base legal própria: apoia o planejamento e a pesquisa de mercado. Concentração não indica irregularidade por si só.",
    ],
  };

  // ----- 11. Minutas disponíveis -------------------------------------------------------------------
  const licitacaoMinuta = { numero: MODULOS.licitacao.numero, modalidade: "pregao" as const, criterio: "menor_preco" as const, objeto: INSUMOS_TR.objeto, dataAbertura: MODULOS.licitacao.dataAbertura, dataEncerramento: MODULOS.licitacao.dataAbertura, valorEstimado: estimativaItem };
  const itensContrato = ct.itens.map((i) => ({ descricao: i.itemId, unidadeMedida: "unidade", quantidadeTotal: String(i.quantidade), valorUnitario: i.valorUnitario.toFixed(2) }));
  const obrigacoesMinuta = CASO.obrigacoes.map((o) => ({ id: o.id, descricao: o.tipo, tipo: "Obrigação contratual", criadoEm: o.criadoEm, dataLimite: o.dataLimite, prazoDias: o.prazoDias }));
  const competenciaMedicao = CASO.medicao.data.slice(0, 7);
  const contratoNaMinuta = { numero: ct.numero, objeto: INSUMOS_TR.objeto };
  const fornecedorNaMinuta = { nome: ct.fornecedor };
  const faltaDeEntrega = "Atraso na entrega da segunda parcela do lote (fictício).";
  const minutas: Array<{ nome: string; documento: ReturnType<typeof planejamento.gerarEtp>; quem: string }> = [
    { nome: "Estudo técnico preliminar", documento: etp, quem: "Planejamento" },
    { nome: "Termo de referência", documento: tr, quem: "Planejamento" },
    { nome: "Edital", documento: planejamento.gerarMinutaEdital(tr, licitacaoMinuta), quem: "Licitação" },
    {
      nome: "Contrato",
      quem: "Contratação",
      documento: planejamento.gerarMinutaContrato({
        orgaoNome: CASO.orgao, numero: ct.numero, licitacaoNumero: MODULOS.licitacao.numero, fornecedorNome: ct.fornecedor, fornecedorCnpj: ct.identificadorFornecedor,
        objeto: INSUMOS_TR.objeto, dataAssinatura: ct.dataAssinatura, dataFim: CASO.obrigacoes[2].dataLimite, valorGlobal: valorContrato.toFixed(2), itens: itensContrato,
        obrigacoes: CASO.obrigacoes.map((o) => ({ descricao: o.tipo, prazoDias: o.prazoDias, dataLimite: o.dataLimite })), tr,
      }),
    },
    {
      nome: "Notificação ao contratado",
      quem: "Fiscalização",
      documento: notificacao.gerarMinutaNotificacao({
        contrato: contratoNaMinuta, fornecedor: fornecedorNaMinuta, prazoResposta: ocorrenciaAgenda.data,
        ocorrencia: { tipo: "Atraso na entrega", gravidade: "média", descricao: faltaDeEntrega, criadoEm: CASO.hojeFiscalizacao },
      }),
    },
    {
      nome: "Termo de recebimento provisório",
      quem: "Fiscalização",
      documento: recebimentoTermo.gerarMinutaTermoRecebimento({
        tipo: "provisorio", contrato: contratoNaMinuta, fornecedor: fornecedorNaMinuta,
        recebimento: { data: CASO.medicao.data, situacao: "divergente", itens: CASO.medicao.itens.map((i) => `${i.itemId}: ${i.quantidadeExecutada} unidades`), divergencias: ["Dois monitores acima do previsto na parcela."] },
        medicao: { numero: 1, competencia: `${competenciaMedicao}-01` },
      }),
    },
    {
      nome: "Termo de recebimento definitivo",
      quem: "Fiscalização",
      documento: recebimentoTermo.gerarMinutaTermoRecebimento({
        tipo: "definitivo", contrato: contratoNaMinuta, fornecedor: fornecedorNaMinuta,
        recebimento: { data: CASO.hojeFiscalizacao, situacao: "conforme", itens: CASO.medicao.itens.map((i) => `${i.itemId}: ${i.quantidadePrevista} unidades`) },
        medicao: { numero: 1, competencia: `${competenciaMedicao}-01` },
      }),
    },
    {
      nome: "Relatório de fiscalização",
      quem: "Fiscalização",
      documento: fiscalizacao.gerarRelatorioFiscalizacao({
        competencia: competenciaMedicao, dataReferencia: CASO.hojeFiscalizacao,
        contrato: { ...contratoNaMinuta, fornecedorNome: ct.fornecedor, valorGlobal: valorContrato },
        medicoes: [{
          numero: 1, competencia: `${competenciaMedicao}-01`, situacao: "aprovada", valorBruto: medicao.valorBruto, valorGlosa: medicao.valorGlosa, valorLiquido: medicao.valorLiquido,
          linhas: itensMedidos.map((i) => ({ descricao: i.itemId, subtotal: i.quantidadeExecutada * i.valorUnitario })),
          glosas: [{ valor: medicao.valorGlosa, motivo: "Quantidade acima da prevista" }],
        }],
        itens: itensMedidos.map((i) => ({ descricao: i.itemId, quantidade: i.quantidadeExecutada, valorUnitario: i.valorUnitario })),
        recebimentos: [{ data: CASO.medicao.data, situacao: "divergente", parecer: null }],
        ocorrencias: [{ criadoEm: CASO.medicao.data, tipo: "Entrega acima do previsto", gravidade: "baixa", descricao: "Dois monitores faturados além do previsto.", status: "aberta" }],
        evidencias: [], obrigacoes: obrigacoesMinuta,
      }),
    },
    {
      nome: "Relatório gerencial mensal",
      quem: "Gestão",
      documento: gestao.gerarRelatorioGerencial({
        orgao: CASO.orgao, competencia: competenciaMedicao, dataReferencia: CASO.hojeFiscalizacao, ciclo: null,
        financeiro: { contratado: valorContrato, medidoNoMes: medicao.valorLiquido, acumulado: medicao.valorLiquido, glosas: medicao.valorGlosa },
        fornecedores: {
          hhi: concentracao.indiceHHI, faixa: concentracao.faixa,
          maiores: concentracao.fornecedores.slice(0, 3).map((f) => ({ nome: f.nome, contratos: f.contratos, valor: f.valorTotalCentavos / 100, participacaoPercentual: f.participacaoPercentual })),
        },
        alertas: consolidados.filter((p) => p.situacao === "vencido").map((p) => ({ nivel: "critico" as const, titulo: p.titulo })),
        prazosProximos30: consolidados.filter((p) => p.situacao === "7dias" || p.situacao === "30dias").map((p) => ({ data: p.data, titulo: p.titulo })),
      }),
    },
  ];
  const linhasEmBranco = (d: ReturnType<typeof planejamento.gerarEtp>) => {
    const dosBlocos = d.secoes.filter((s) => /^Assinatura/i.test(s.titulo)).flatMap((s) => s.texto.split("\n"));
    return [...dosBlocos, ...(d.assinaturas ?? [])].filter((l) => l.includes("____")).length;
  };
  const assinaturaCelula = (d: ReturnType<typeof planejamento.gerarEtp>): Celula => {
    const n = linhasEmBranco(d);
    return n > 0 ? c(`${plural(n, "linha", "linhas")} em branco`, "neutro") : c("Sem bloco de assinatura; o órgão assina fora do sistema", "neutro");
  };
  const totalEmBranco = minutas.reduce((s, m) => s + linhasEmBranco(m.documento), 0);
  const totalPendente = minutas.reduce((s, m) => s + m.documento.secoes.filter((x) => x.pendente).length, 0);
  registrar("Minutas disponíveis", "criacao", "minutas", ct.id, "Minutas geradas para revisão humana, sem assinatura", CASO.hojeFiscalizacao, {
    minutas: minutas.length, titulos: minutas.map((m) => m.documento.titulo), linhasAssinaturaEmBranco: totalEmBranco,
  });

  const etapaMinutas: EtapaDemo = {
    id: "minutas",
    ordem: 11,
    bloco: "gestao",
    titulo: "Minutas disponíveis",
    resumo: "O sistema redige o primeiro texto de cada documento do ciclo a partir do que já está cadastrado. Todas saem como minuta, com os campos de julgamento a preencher e a assinatura em branco: o software não assina.",
    servidor: [
      "Pede a minuta no módulo correspondente, a partir dos dados já registrados.",
      "Completa os campos a preencher, confere o texto e as referências legais.",
      "Imprime ou exporta a minuta e colhe a assinatura de quem tem competência, fora do sistema.",
    ],
    destaques: [
      { rotulo: "Tipos de minuta", valor: String(minutas.length), detalhe: "Do estudo técnico ao relatório gerencial", tom: "primario" },
      { rotulo: "Todas como minuta", valor: minutas.every((m) => m.documento.titulo.startsWith("Minuta")) ? "Sim" : "Não", detalhe: "O título de cada documento começa por Minuta", tom: "sucesso" },
      { rotulo: "Campos a preencher", valor: String(totalPendente), detalhe: "Seções que o sistema deixa para o servidor", tom: "alerta" },
      { rotulo: "Linhas de assinatura em branco", valor: String(totalEmBranco), detalhe: "O software não assina nem atesta", tom: "neutro" },
    ],
    tabelas: [{
      titulo: "Minutas que o sistema gera",
      colunas: [{ rotulo: "Minuta" }, { rotulo: "Módulo" }, { rotulo: "Seções", alinhar: "direita" }, { rotulo: "A preencher", alinhar: "direita" }, { rotulo: "Assinatura" }],
      linhas: minutas.map((m) => [
        c(m.documento.titulo), c(m.quem), c(String(m.documento.secoes.length)), c(String(m.documento.secoes.filter((x) => x.pendente).length)), assinaturaCelula(m.documento),
      ]),
      nota: "Os textos de cada minuta partem de modelos e dos dados cadastrados; as referências legais ficam para o órgão conferir.",
    }],
    alertas: [planejamento.AVISO_REVISAO],
    motores: [
      "planejamento.gerarEtp", "planejamento.gerarTr", "planejamento.gerarMinutaEdital", "planejamento.gerarMinutaContrato", "notificacao.gerarMinutaNotificacao",
      "recebimentoTermo.gerarMinutaTermoRecebimento", "fiscalizacao.gerarRelatorioFiscalizacao", "gestao.gerarRelatorioGerencial",
    ],
    fundamento: [
      "Minuta é texto de apoio: não substitui parecer jurídico nem a conferência do regulamento do órgão, e só produz efeito depois de revisada e assinada por quem tem competência.",
    ],
  };

  // ----- Trilha de auditoria -----------------------------------------------------------------------
  // Mesmo cálculo de produção (hash v2 de @contratacao/db/hash-cadeia), com a cadeia mantida em memória.
  const cadeia: EventoVerificavel[] = [];
  for (const r of registros) {
    const hashAnterior = cadeia.at(-1)?.hash ?? null;
    const campos = {
      versaoHash: VERSAO_HASH_ATUAL, organizacaoId: CASO.organizacaoId, tipo: r.tipo, entidade: r.entidade, entidadeId: r.entidadeId,
      atorId: null, payload: jsonCanonico(r.payload), hashAnterior, sequencia: cadeia.length + 1, criadoEm: r.criadoEm,
    };
    cadeia.push({ ...campos, hash: calcularHashEvento(campos) });
  }
  const integra = verificarCadeiaEventos(cadeia);
  const alvo = cadeia.findIndex((e) => e.tipo === "medicao");
  const adulterada = cadeia.map((e, i) => (i === alvo ? { ...e, payload: jsonCanonico({ ...medicao, valorGlosa: 0, valorLiquido: medicao.valorBruto }) } : e));
  const verificacaoAdulterada = verificarCadeiaEventos(adulterada);

  return {
    aviso: AVISO_DEMONSTRACAO,
    orgao: CASO.orgao,
    objeto: dfd.descricaoNecessidade,
    resumo: [
      { rotulo: "Previsto no plano anual", valor: moeda(doCaso.item.valorEstimado), detalhe: doCaso.item.descricao, tom: "neutro" },
      { rotulo: "Preço de referência apurado", valor: moeda(precos.estimativa), detalhe: `por ${itemPesquisado.unidade}, pela ${precos.metodo}`, tom: "primario" },
      { rotulo: "Valor contratado", valor: moeda(valorContrato), detalhe: `Contrato ${ct.numero}`, tom: "primario" },
      { rotulo: "Glosado na primeira medição", valor: moeda(medicao.valorGlosa), detalhe: "quantidade acima do previsto", tom: "alerta" },
    ],
    etapas: [
      etapaPlanejamento, etapaPreparatoria, etapaContratacao, etapaFiscalizacao, etapaControle,
      etapaAditivos, etapaProrrogacao, etapaSancao, etapaAgenda, etapaFornecedores, etapaMinutas,
    ],
    gestaoContrato: montarGestaoContrato(),
    atasRegistro: montarAtasDemonstracao(),
    pagamentos: demonstrarPagamentos(),
    trilha: {
      eventos: cadeia.map((e, i) => ({
        sequencia: Number(e.sequencia), etapa: registros[i]!.etapa, tipo: e.tipo, entidade: e.entidade, descricao: registros[i]!.descricao,
        criadoEm: String(e.criadoEm), hashAnterior: e.hashAnterior, hash: e.hash,
      })),
      integra: integra.ok,
      adulteracao: {
        sequenciaAlterada: alvo + 1,
        descricao: "Alguém zera a glosa da medição direto no registro, depois de gravado.",
        detectada: !verificacaoAdulterada.ok,
        falhaEm: verificacaoAdulterada.falhaEm,
      },
      algoritmo: "SHA-256 sobre o conteúdo canônico do evento e o hash do evento anterior",
    },
    notaRevisao: planejamento.AVISO_REVISAO,
  };
}
