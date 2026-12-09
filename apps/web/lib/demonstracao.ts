// Montagem da demonstração pública (/demonstracao): um caso fictício único percorre o ciclo inteiro.
// Função pura: sem banco, sem rede, sem relógio. As entradas (o que o servidor digitaria) são fictícias e
// ficam declaradas aqui; todo número exibido na tela sai dos motores reais de packages/domain e da função
// de hash que a trilha de auditoria usa em produção.
import {
  calcularMedicao, calcularVencimentos, validarDesignacao, validarExecucao,
  conciliacaoPncp, monitorTce, planejamento,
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
    etapas: [etapaPlanejamento, etapaPreparatoria, etapaContratacao, etapaFiscalizacao, etapaControle],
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
