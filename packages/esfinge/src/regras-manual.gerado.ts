// GERADO por tools/extrair-regras.ts a partir de MANUAL-2026-V2. Não editar à mão: rode o extrator de novo.
import type { RegraManual } from "./extrator";

export const FONTE_REGRAS = "MANUAL-2026-V2";
export const REGRAS_MANUAL: RegraManual[] = [
 {
  "codigo": "CON001",
  "modulo": "Planejamento",
  "fase": "PPA - Plano Plurianual",
  "descricao": "Verifica a existência do PPA",
  "condicao": "Caso não exista Plano Plurianual no primeiro mês do ano de início do PPA.",
  "severidade": "impeditiva",
  "pagina": 518
 },
 {
  "codigo": "CON002",
  "modulo": "Planejamento",
  "fase": "PPA - Plano Plurianual",
  "descricao": "Verifica a existência de Programa de Governo no PPA",
  "condicao": "Caso exista Plano Plurianual, mas não exista ocorrência dos Programas de Governo.",
  "severidade": "nao_impeditiva",
  "pagina": 518
 },
 {
  "codigo": "CON003",
  "modulo": "Planejamento",
  "fase": "PPA - Plano Plurianual",
  "descricao": "Verifica o desdobramento de Programa em Ações",
  "condicao": "Caso exista Programa de Governo sem pelo menos uma Ação de Governo vinculada.",
  "severidade": "nao_impeditiva",
  "pagina": 518
 },
 {
  "codigo": "CON004",
  "modulo": "Planejamento",
  "fase": "PPA - Plano Plurianual",
  "descricao": "Verifica a existência de dados da Audiência Pública do PPA",
  "condicao": "Caso exista Plano Plurianual sem Audiência Pública vinculada.",
  "severidade": "nao_impeditiva",
  "pagina": 518
 },
 {
  "codigo": "CON005",
  "modulo": "Planejamento",
  "fase": "PPA - Plano Plurianual",
  "descricao": "Verifica a existência de Metas Físicas para as Ações",
  "condicao": "Caso exista Ação de Governo sem Meta Física associada.",
  "severidade": "nao_impeditiva",
  "pagina": 518
 },
 {
  "codigo": "CON006",
  "modulo": "Planejamento",
  "fase": "PPA - Plano Plurianual",
  "descricao": "Verifica a existência de Metas Físicas Realizadas no mês de dezembro",
  "condicao": "Caso exista Meta Física Planejada sem Meta Física Realizada no mês de dezembro.",
  "severidade": "nao_impeditiva",
  "pagina": 518
 },
 {
  "codigo": "CON011",
  "modulo": "Planejamento",
  "fase": "LDO - Lei de Diretrizes Orçamentárias",
  "descricao": "Verificar a existência da LDO",
  "condicao": "Caso não exista LDO no primeiro mês do exercício da LDO.",
  "severidade": "impeditiva",
  "pagina": 518
 },
 {
  "codigo": "CON012",
  "modulo": "Planejamento",
  "fase": "LDO - Lei de Diretrizes Orçamentárias",
  "descricao": "Verifica a existência de dados da Audiência Pública da LDO",
  "condicao": "Caso não exista Audiência Pública no primeiro mês do exercício da LDO.",
  "severidade": "nao_impeditiva",
  "pagina": 518
 },
 {
  "codigo": "CON013",
  "modulo": "Planejamento",
  "fase": "LDO - Lei de Diretrizes Orçamentárias",
  "descricao": "Verifica a existência de Ações de Governo na LDO",
  "condicao": "Caso não exista Ação de Governo no primeiro mês do exercício da LDO.",
  "severidade": "nao_impeditiva",
  "pagina": 518
 },
 {
  "codigo": "CON014",
  "modulo": "Planejamento",
  "fase": "LDO - Lei de Diretrizes Orçamentárias",
  "descricao": "Verifica a existência de Prioridades na LDO",
  "condicao": "Caso não exista Meta Prioridade no primeiro mês do exercício da LDO.",
  "severidade": "nao_impeditiva",
  "pagina": 519
 },
 {
  "codigo": "CON015",
  "modulo": "Planejamento",
  "fase": "LDO - Lei de Diretrizes Orçamentárias",
  "descricao": "Verifica a existência de Meta Fiscal na LDO",
  "condicao": "Caso não existam Metas Fiscais no primeiro mês do exercício da LDO.",
  "severidade": "nao_impeditiva",
  "pagina": 519
 },
 {
  "codigo": "CON016",
  "modulo": "Planejamento",
  "fase": "LDO - Lei de Diretrizes Orçamentárias",
  "descricao": "Verifica a consistência de dados da Compensação de Renúncia de Receitas ou do Aumento de Despesa de Caráter Continuado",
  "condicao": "Caso a soma da Renúncia Receita/Aumento Despesa seja maior que a soma da Compensação Renúncia Receita/Aumento Despesa.",
  "severidade": "nao_impeditiva",
  "pagina": 519
 },
 {
  "codigo": "CON017",
  "modulo": "Planejamento",
  "fase": "LDO - Lei de Diretrizes Orçamentárias",
  "descricao": "Verifica a consistência de dados da Aplicação de Recursos Oriundos da Alienação de Bens",
  "condicao": "Caso a soma da Alienação de Ativos seja maior que a soma da Aplicação da Alienação de Ativos.",
  "severidade": "nao_impeditiva",
  "pagina": 519
 },
 {
  "codigo": "CON031",
  "modulo": "Planejamento",
  "fase": "LOA - Lei Orçamentária Anual",
  "descricao": "Verificar a existência de dados do Orçamento",
  "condicao": "Caso não exista Orçamento no primeiro mês do exercício da LOA.",
  "severidade": "impeditiva",
  "pagina": 519
 },
 {
  "codigo": "CON032",
  "modulo": "Planejamento",
  "fase": "LOA - Lei Orçamentária Anual",
  "descricao": "Verificar a existência de dados da Audiência Pública da LOA",
  "condicao": "Caso não exista Audiência Pública no primeiro mês do exercício da LOA.",
  "severidade": "nao_impeditiva",
  "pagina": 519
 },
 {
  "codigo": "CON033",
  "modulo": "Planejamento",
  "fase": "LOA - Lei Orçamentária Anual",
  "descricao": "Verifica a existência de Órgãos/Unidades Orçamentárias",
  "condicao": "Caso não exista Unidade Orçamentária no primeiro mês do exercício da LOA.",
  "severidade": "impeditiva",
  "pagina": 519
 },
 {
  "codigo": "CON034",
  "modulo": "Planejamento",
  "fase": "LOA - Lei Orçamentária Anual",
  "descricao": "Verifica a existência de Projeto/Atividade",
  "condicao": "Caso não exista Projeto/Atividade no primeiro mês do exercício da LOA.",
  "severidade": "impeditiva",
  "pagina": 519
 },
 {
  "codigo": "CON035",
  "modulo": "Planejamento",
  "fase": "LOA - Lei Orçamentária Anual",
  "descricao": "Verifica a existência de Previsão da Receita",
  "condicao": "Caso não exista Previsão da Receita no primeiro mês do exercício da LOA.",
  "severidade": "impeditiva",
  "pagina": 519
 },
 {
  "codigo": "CON036",
  "modulo": "Planejamento",
  "fase": "LOA - Lei Orçamentária Anual",
  "descricao": "Verifica a existência de Dotações Orçamentárias",
  "condicao": "Caso não exista Dotações Orçamentárias, por Fonte de Recursos, no primeiro mês do exercício da LOA.",
  "severidade": "impeditiva",
  "pagina": 519
 },
 {
  "codigo": "CON037",
  "modulo": "Planejamento",
  "fase": "LOA - Lei Orçamentária Anual",
  "descricao": "Verifica o equilíbrio entre a Receita Prevista e a Despesa Fixada no orçamento corrente",
  "condicao": "Caso o total do valor orçado da Previsão da Receita seja diferente do total do valor orçado das Dotações Orçamentárias.",
  "severidade": "nao_impeditiva",
  "pagina": 519
 },
 {
  "codigo": "CON038",
  "modulo": "Planejamento",
  "fase": "Alteração Orçamentária",
  "descricao": "Verifica a suficiência de Fonte de Recursos para abertura de Crédito Adicional",
  "condicao": "Validação executada para cada Número do Texto Jurídico (Decreto ou Resolução). Caso a soma do valor da Fonte de Recurso (Fonte de Recursos de Crédito Adicional) seja diferente da soma do valor da Alteração (Alteração Orçamentária) dos tipos 01 - Crédito Suplementar, 02- Crédito Especial e 06 - Incremento por Transposição, Transferência ou Remanejamento (art. 167, VI da CF/88).",
  "severidade": "impeditiva",
  "pagina": 520
 },
 {
  "codigo": "CON039",
  "modulo": "Planejamento",
  "fase": "Alteração Orçamentária",
  "descricao": "Verifica o equilíbrio entre as reduções e os incrementos das alterações orçamentárias por Transposição ou Remanejamento",
  "condicao": "Validação executada para cada Número do Texto Jurídico (Decreto ou Resolução). Caso a soma do valor da Alteração (Alteração Orçamentária) do tipo \"05 - Redução por Transposição ou Remanejamento\" seja diferente da soma do tipo \"06 - Incremento por Transposição ou Remanejamento\".",
  "severidade": "impeditiva",
  "pagina": 520
 },
 {
  "codigo": "CON044",
  "modulo": "Planejamento",
  "fase": "LOA - Lei Orçamentária Anual",
  "descricao": "Verifica a existência de pelo menos uma Fonte de Recursos diferente de \"500-Recursos não vinculados de impostos, 501 - Outros recursos não vinculados, 753 - recursos provenientes de taxas, contribuições e preços públicos e 759 - Recursos vinculados a fundos\" no Orçamento",
  "condicao": "Caso não exista pelo menos um código de Especificação das Destinações de Recursos diferente de 500, 501, 753 e 759 na Dotação Orçamentária, por Fonte de Recursos, no primeiro mês do exercício da LOA. Obs.: Não Aplicável para Consórcio Público.",
  "severidade": "impeditiva",
  "pagina": 520
 },
 {
  "codigo": "CON045",
  "modulo": "Planejamento",
  "fase": "Alteração Orçamentária",
  "descricao": "Verifica o equilíbrio entre as reduções e as adições das alterações orçamentárias por Anulação de Dotações",
  "condicao": "Validação executada para cada Número do Texto Jurídico (Decreto ou Resolução). Caso a soma do valor da Fonte de Recurso (Fonte de Recursos de Crédito Adicional) dos tipos \"03 - Anulação de Créditos Ordinários\" e \"05 - Anulação da Reserva de Contingência\" seja diferente da soma do valor da Alteração (Alteração Orçamentária) dos tipos \"04 - Anulação\" e “05 - Redução por Transposição ou Remanejamento “.",
  "severidade": "impeditiva",
  "pagina": 520
 },
 {
  "codigo": "CON046",
  "modulo": "Planejamento",
  "fase": "LOA - Lei Orçamentária Anual",
  "descricao": "Verifica a compatibilidade entre a Natureza da Receita e a Fonte de Recursos",
  "condicao": "Caso a Previsão Inicial da Receita contenha registro de Natureza de Receita incompatível com a Fonte de Recursos. A compatibilidade esperada está descrita no arquivo “Compatibilidade Natureza Receita x Fonte Recursos”, disponível em 2025 - Documentação Contábil.",
  "severidade": "nao_impeditiva",
  "pagina": 520
 },
 {
  "codigo": "CON159",
  "modulo": "Planejamento",
  "fase": "Alteração Orçamentária",
  "descricao": "Verifica a existência de Fonte de Recursos para Abertura de Crédito Adicional",
  "condicao": "Validação executada para cada Número do Texto Jurídico (Decreto ou Resolução). Caso a Alteração Orçamentária dos tipos \"01-Suplementação\" e \"02- Crédito Especial\" não possua uma Fonte de Recurso (Fonte de Recursos de Crédito Adicional) vinculada.",
  "severidade": "impeditiva",
  "pagina": 521
 },
 {
  "codigo": "CON174",
  "modulo": "Planejamento",
  "fase": "LOA - Lei Orçamentária Anual",
  "descricao": "Verifica totalizadores da LOA Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase LOA - Lei Orçamentária Anual.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 521
 },
 {
  "codigo": "CON175",
  "modulo": "Planejamento",
  "fase": "LDO - Lei de Diretrizes Orçamentárias",
  "descricao": "Verifica totalizadores da LDO Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase LDO - Lei de Diretrizes Orçamentária.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 521
 },
 {
  "codigo": "CON176",
  "modulo": "Planejamento",
  "fase": "PPA - Plano Plurianual",
  "descricao": "Verifica totalizadores do PPA Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase PPA - Plano Plurianual.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 521
 },
 {
  "codigo": "CON177",
  "modulo": "Planejamento",
  "fase": "Alteração PPA - Plano Plurianual",
  "descricao": "Verifica totalizadores da Alteração do PPA Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase Alteração PPA - Plano Plurianual.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 521
 },
 {
  "codigo": "CON178",
  "modulo": "Planejamento",
  "fase": "Meta Física Realizada",
  "descricao": "Verifica totalizadores da Meta Física Realizada Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase Meta Física Realizada.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 521
 },
 {
  "codigo": "CON179",
  "modulo": "Planejamento",
  "fase": "Alteração Orçamentária",
  "descricao": "Verifica totalizadores da Alteração Orçamentária Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase Alteração Orçamentária - Detalhamento.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 521
 },
 {
  "codigo": "CON180",
  "modulo": "Planejamento",
  "fase": "Alteração Orçamentária",
  "descricao": "Verifica totalizadores da Lei de Alteração Orçamentária Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase Alteração Orçamentária - Lei Autorizadora.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 521
 },
 {
  "codigo": "CON655",
  "modulo": "Planejamento",
  "fase": "LOA - Lei Orçamentária Anual",
  "descricao": "Verifica a utilização da fonte de recursos exclusiva dos Consórcios Públicos na Previsão Inicial da Receita",
  "condicao": "Caso exista previsão inicial de receita vinculada à fonte de recursos 880 - Recursos Próprios dos Consórcios - em Unidade Gestora diferente de Consórcio Público.",
  "severidade": "nao_impeditiva",
  "pagina": 521
 },
 {
  "codigo": "CON656",
  "modulo": "Planejamento",
  "fase": "LOA - Lei Orçamentária Anual",
  "descricao": "Verifica a utilização da fonte de recursos exclusiva dos Consórcios Públicos na Dotação Inicial da Despesa",
  "condicao": "Caso exista dotação inicial de despesa vinculada à fonte de recursos 880 - Recursos Próprios dos Consórcios - em Unidade Gestora diferente de Consórcio Público.",
  "severidade": "nao_impeditiva",
  "pagina": 521
 },
 {
  "codigo": "CON657",
  "modulo": "Planejamento",
  "fase": "Alteração Orçamentária",
  "descricao": "Verifica a utilização da fonte de recursos exclusiva dos Consórcios Públicos em Alteração Orçamentária",
  "condicao": "Caso exista alteração orçamentária em despesa vinculada à fonte de recursos 880 - Recursos Próprios dos Consórcios - em Unidade Gestora diferente de Consórcio Público.",
  "severidade": "nao_impeditiva",
  "pagina": 522
 },
 {
  "codigo": "CON660",
  "modulo": "Planejamento",
  "fase": "Alteração Orçamentária",
  "descricao": "Verifica a compatibilidade entre a Lei Autorizativa e o detalhamento da Alteração Orçamentária",
  "condicao": "Validação executada para cada Número do Texto Jurídico (Decreto ou Resolução). Caso o tipo de alteração, informado na Alteração Orçamentária, seja diferente do tipo de alteração informado na Lei Autorizadora. Caso o somatório dos valores da Alteração Orçamentária, para cada Lei Autorizativa diferente da LOA, seja superior ao Valor da Alteração Orçamentária Autorizado pela Lei. Caso a Lei Autorizativa seja a LOA e a Alteração Orçamentária não esteja vinculada aos tipos 01-Crédito Suplementar ou 04-Anulação de Dotação. Caso o somatório dos valores da Alteração Orçamentária, para a Lei Autorizativa que representa a LOA, seja superior ao Valor autorizado na LOA para Abertura de Créditos Suplementares. Obs.: Para o caso de Alteração Orçamentária com tipo 03-Crédito Extraordinário, não será requerido o cadastro prévio de Lei Autorizativa.",
  "severidade": "impeditiva",
  "pagina": 522
 },
 {
  "codigo": "CON662",
  "modulo": "Planejamento",
  "fase": "LOA - Lei Orçamentária Anual",
  "descricao": "Verifica a existência de Dotação Inicial da Despesa com Grupo Fonte 2 – Exercícios Anteriores",
  "condicao": "Caso a Dotação Inicial da Despesa tenha a informação do Grupo Fonte igual a 2 – Exercícios Anteriores.",
  "severidade": "nao_impeditiva",
  "pagina": 522
 },
 {
  "codigo": "CON688",
  "modulo": "Planejamento",
  "fase": "Alteração Orçamentária",
  "descricao": "Verifica o tipo de texto jurídico utilizado na Alteração Orçamentária",
  "condicao": "Validação executada para cada Número do Texto Jurídico (Decreto ou Resolução). Caso o tipo de texto jurídico, informado na Alteração Orçamentária, seja igual a 03 - Resolução e a Unidade Gestora da despesa seja diferente de Consórcio Público ou Câmara de Vereadores. Resumo: Consórcio Público aceita apenas o tipo 03 - Resolução. Câmara de Vereadores aceita os tipos 01 - Decreto e 03 - Resolução. Demais Unidades Gestoras aceita apenas o tipo 01 - Decreto.",
  "severidade": "impeditiva",
  "pagina": 522
 },
 {
  "codigo": "CON693",
  "modulo": "Planejamento",
  "fase": "Alteração Orçamentária",
  "descricao": "Verifica as alterações orçamentárias com base no valor autorizado na LOA para abertura de créditos",
  "condicao": "Caso o somatório dos valores das Alterações Orçamentárias, para a Lei Autorizativa que representa a LOA, seja superior ao Valor suplementares autorizado na LOA para Abertura de Créditos Suplementares.",
  "severidade": "nao_impeditiva",
  "pagina": 522
 },
 {
  "codigo": "RNE007",
  "modulo": "Planejamento",
  "fase": "LOA - Lei Orçamentária Anual",
  "descricao": "Verifica as Ações de Governo da LDO que não constam na LOA",
  "condicao": "Caso a Ação de Governo exista na LDO, mas não esteja presente na LOA.",
  "severidade": "nao_impeditiva",
  "pagina": 523
 },
 {
  "codigo": "RNE008",
  "modulo": "Planejamento",
  "fase": "LOA - Lei de Diretrizes Orçamentárias",
  "descricao": "Verifica as Ações de Governo do PPA que não constam na LDO",
  "condicao": "Caso a Ação de Governo exista no PPA, mas não esteja presente na LDO.",
  "severidade": "nao_impeditiva",
  "pagina": 523
 },
 {
  "codigo": "RNE012",
  "modulo": "Planejamento",
  "fase": "LOA - Lei Orçamentária Anual",
  "descricao": "Verifica a compatibilidade da LOA com as Metas Fiscais da LDO",
  "condicao": "Caso o total da receita prevista e/ou o total da despesa fixada, na LOA, seja diferente da receita total e/ou da despesa total informado nas metas fiscais da LDO.",
  "severidade": "nao_impeditiva",
  "pagina": 523
 },
 {
  "codigo": "RNE015",
  "modulo": "Planejamento",
  "fase": "LOA - Lei Orçamentária Anual",
  "descricao": "Verifica a existência de despesas com conservação do patrimônio na LOA",
  "condicao": "Caso não existam despesas da LOA vinculadas ao tipo de dotação 01 - Dotação destinada à conservação do Patrimônio Público.",
  "severidade": "nao_impeditiva",
  "pagina": 523
 },
 {
  "codigo": "CON051",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica a existência de Empenho Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso não exista Empenho no mês.",
  "severidade": "nao_impeditiva",
  "pagina": 525
 },
 {
  "codigo": "CON052",
  "modulo": "Execução Orçamentária",
  "fase": "Liquidação",
  "descricao": "Verifica a existência de Liquidação Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso não exista Liquidação de Empenho no mês.",
  "severidade": "nao_impeditiva",
  "pagina": 525
 },
 {
  "codigo": "CON053",
  "modulo": "Execução Orçamentária",
  "fase": "Pagamento",
  "descricao": "Verifica a existência de Pagamento de Empenho Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso não exista Pagamento de Empenho no mês.",
  "severidade": "nao_impeditiva",
  "pagina": 525
 },
 {
  "codigo": "CON054",
  "modulo": "Execução Orçamentária",
  "fase": "Liquidação",
  "descricao": "Verifica a consistência dos dados da Liquidação Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso o valor liquidado, menos seus respectivos estornos, for maior que o valor empenhado, menos seus respectivos estornos, para o mesmo empenho.",
  "severidade": "impeditiva",
  "pagina": 525
 },
 {
  "codigo": "CON055",
  "modulo": "Execução Orçamentária",
  "fase": "Pagamento",
  "descricao": "Verifica a consistência dos dados do Pagamento Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso o valor pago, menos seus respectivos estornos, for maior que o valor empenhado, menos seus respectivos estornos, para o mesmo empenho.",
  "severidade": "impeditiva",
  "pagina": 525
 },
 {
  "codigo": "CON056",
  "modulo": "Execução Orçamentária",
  "fase": "Subempenho",
  "descricao": "Verifica a consistência dos dados de Subempenho Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso o valor do subempenho, menos seus respectivos estornos, for maior que o valor empenhado, menos seus respectivos estornos, para o mesmo empenho.",
  "severidade": "impeditiva",
  "pagina": 525
 },
 {
  "codigo": "CON057",
  "modulo": "Execução Orçamentária",
  "fase": "Estorno Liquidação",
  "descricao": "Verifica a consistência dos dados de Estorno de Liquidação Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso o valor estornado da liquidação for maior que o valor liquidado para o mesmo Empenho.",
  "severidade": "impeditiva",
  "pagina": 525
 },
 {
  "codigo": "CON058",
  "modulo": "Execução Orçamentária",
  "fase": "Estorno Pagamento",
  "descricao": "Verifica a consistência dos dados de Estorno de Pagamento Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso o valor estornado do pagamento for maior que o valor pago (bruto), para o mesmo empenho.",
  "severidade": "impeditiva",
  "pagina": 525
 },
 {
  "codigo": "CON059",
  "modulo": "Execução Orçamentária",
  "fase": "Estorno Empenho",
  "descricao": "Verifica a consistência dos dados de Estorno de Empenho Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso o valo estornado do empenho for maior que o valor empenhado (bruto), para o mesmo empenho.",
  "severidade": "impeditiva",
  "pagina": 525
 },
 {
  "codigo": "CON060",
  "modulo": "Execução Orçamentária",
  "fase": "Estorno",
  "descricao": "Verifica a consistência dos Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Subempenho dados de Estorno de Subempenho Caso o valor estorno do subempenho for maior que o valor do subempenho (bruto), para o mesmo empenho.",
  "severidade": "impeditiva",
  "pagina": 525
 },
 {
  "codigo": "CON063",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica a quebra de sequência numérica dos Empenhos Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso houver quebra de sequência na numeração dos empenhos do mês.",
  "severidade": "impeditiva",
  "pagina": 526
 },
 {
  "codigo": "CON064",
  "modulo": "Execução Orçamentária",
  "fase": "Pagamento Empenho",
  "descricao": "Verifica a consistência dos dados de Desembolso no Pagamento de Empenho Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso o valor do desembolso seja diferente do valor pago, para o mesmo pagamento de empenho.",
  "severidade": "impeditiva",
  "pagina": 526
 },
 {
  "codigo": "CON160",
  "modulo": "Execução Orçamentária",
  "fase": "Pagamento Empenho",
  "descricao": "Verifica a divergência no empenho do pagamento e da liquidação.",
  "condicao": "Caso o valor do empenho menos seus estornos e mais seus reforços, divirja de suas liquidações menos estornos de liquidação e pagamentos menos estornos de pagamentos.",
  "severidade": "impeditiva",
  "pagina": 526
 },
 {
  "codigo": "CON163",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica a existência de Licitação",
  "condicao": "Caso exista Licitação informada no Empenho, mas não encontre correspondência nos dados enviados pelo módulo Atos Jurídicos.",
  "severidade": "impeditiva",
  "pagina": 526
 },
 {
  "codigo": "CON164",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica a existência de Contrato",
  "condicao": "Caso exista Contrato informado no Empenho, mas não encontre correspondência nos dados enviados pelo módulo Atos Jurídicos.",
  "severidade": "impeditiva",
  "pagina": 526
 },
 {
  "codigo": "CON165",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica a existência de Convênio",
  "condicao": "Caso exista Convênio informado no Empenho, mas não encontre correspondência nos dados enviados pelo módulo Atos Jurídicos.",
  "severidade": "impeditiva",
  "pagina": 526
 },
 {
  "codigo": "CON166",
  "modulo": "Execução Orçamentária",
  "fase": "Liquidação",
  "descricao": "Verifica a consistência do valor dos Documentos Comprobatórios da Liquidação Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso o somatório do valor dos documentos comprobatórios seja menor que o valor da liquidação do empenho.",
  "severidade": "impeditiva",
  "pagina": 526
 },
 {
  "codigo": "CON167",
  "modulo": "Execução Orçamentária",
  "fase": "Liquidação",
  "descricao": "Verifica a existência do valor dos Documentos Comprobatórios da Liquidação Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso não exista Documento Comprobatório da Liquidação para os empenhos vinculados às modalidades de aplicação 90, 91, 93, 94, 95 e 96, conjugados com os elementos de despesa 30, 32, 34, 35, 36, 37, 39, 40, 51, 52 e 62 e com a condição “N” no campo “Indicativo de Prestação de Contas”.",
  "severidade": "impeditiva",
  "pagina": 526
 },
 {
  "codigo": "CON168",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica a execução de despesas do Poder Legislativo Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso exista empenho vinculado à Função de Governo “01 – Legislativa” em Unidade Gestora diferente de “02 – Câmara Municipal”.",
  "severidade": "impeditiva",
  "pagina": 526
 },
 {
  "codigo": "CON169",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica a existência de",
  "condicao": "Caso exista empenho vinculado a credor que tenha o mesmo CNPJ da Unidade Gestora, exceto para empenho em que o CNPJ do credor seja o mesmo da Unidade Gestora os seguintes casos: 1) Para a UG do RPPS: Elemento de Despesa 13. 2) Para todas as Unidades Gestoras: Elementos de Despesa 01, 03, 04, 05, 08, 11, 12, 13.99, 16, 17, 18, 36.07, 36.45, 39.44, 39.75, 46, 47, 49, 91, 92, 93, 94 e 95, 97.",
  "severidade": "impeditiva",
  "pagina": 526
 },
 {
  "codigo": "CON170",
  "modulo": "Execução Orçamentária",
  "fase": "Liquidação",
  "descricao": "Verifica a existência de Documento Comprobatório da Liquidação em que o CNPJ do Credor é o mesmo da Unidade Gestora",
  "condicao": "Caso ocorra documento comprobatório em que o campo \"Código do CIC do emitente\" (CNPJ) constante do arquivo \"DocumentoComprobatorio.txt\" seja igual ao CNPJ constante no cadastro da Unidade Gestora que está executando a despesa, exceto quando o tipo de documento for igual a 15 - Guia de Recolhimento do serviço 67 – Tipo de Documento Comprobatório.",
  "severidade": "impeditiva",
  "pagina": 527
 },
 {
  "codigo": "CON171",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica a utilização irregular da Reserva de Contingência Aplicar para a esfera estadual e municipal (exceto empresas) Condição:",
  "condicao": "Caso exista empenho vinculado à Função/Subfunção 99.999 ou 99.997, onde: 99= Função Reserva de Contingência 997= Subfunção Reserva RPPS 999=Subfunção Reserva de Contingência",
  "severidade": "impeditiva",
  "pagina": 527
 },
 {
  "codigo": "CON172",
  "modulo": "Execução Orçamentária",
  "fase": "Liquidação",
  "descricao": "Verifica totalizadores informados de Liquidação Condição: Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase Liquidação.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 527
 },
 {
  "codigo": "CON173",
  "modulo": "Execução Orçamentária",
  "fase": "Pagamento",
  "descricao": "Verifica totalizadores informados Pagamento Empenho Condição: Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase de Pagamento Empenho.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 527
 },
 {
  "codigo": "CON625",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica a regra do campo \"Número do Edital ou Código de Registro do processo licitatório\" quando for preenchido com \"Sem licitação\" Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso a regra associada ao preenchimento do campo \"Número do Edital ou Código de Registro do processo licitatório\" como \"Sem licitação\" não seja observada.",
  "severidade": "nao_impeditiva",
  "pagina": 527
 },
 {
  "codigo": "CON626",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica a regra do campo \"Número do Contrato ou Termo Aditivo\" quando for preenchido com \"Sem Contrato\" Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso a regra associada ao preenchimento do campo \"Número do Contrato ou Termo Aditivo\" como \"Sem Contrato\" não seja observada.",
  "severidade": "nao_impeditiva",
  "pagina": 527
 },
 {
  "codigo": "CON654",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica CPF/CNPJ irregulares no empenho orçamentário",
  "condicao": "Caso o CPF/CNPJ do Credor, informado no Empenho, esteja em situação de irregularidade cadastral.",
  "severidade": "nao_impeditiva",
  "pagina": 527
 },
 {
  "codigo": "CON658",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica a utilização da fonte de recursos exclusiva dos Consórcios",
  "condicao": "Caso exista empenho vinculado à fonte de recursos 880 - Recursos Próprios dos Consórcios - em Unidade Gestora diferente de Consórcio Público.",
  "severidade": "nao_impeditiva",
  "pagina": 527
 },
 {
  "codigo": "CON670",
  "modulo": "Execução Orçamentária",
  "fase": "Públicos Empenho",
  "descricao": "Verifica a consistência entre o Credor do Empenho e o Fornecedor Contratado",
  "condicao": "Caso o Empenho esteja vinculado a um Contrato e o CPF/CNPJ do Credor do Empenho seja diferente do CPF/CNPJ do Fornecedor Contratado.",
  "severidade": "nao_impeditiva",
  "pagina": 528
 },
 {
  "codigo": "CON671",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica a consistência entre o Empenho e a Situação da Licitação",
  "condicao": "Caso o Empenho esteja vinculado a uma Licitação cuja situação seja uma das que estão elencadas no campo \"Número do Edital de Licitação, Número do Processo/Termo (Dispensa ou Inexigibilidade), ou Código de Registro\" do Empenho.",
  "severidade": "nao_impeditiva",
  "pagina": 528
 },
 {
  "codigo": "CON672",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica a consistência entre o Empenho e a Situação do Contrato",
  "condicao": "Caso o Empenho esteja vinculado a um Contrato cuja situação seja uma das que estão elencadas no campo \"Número do Contrato ou Termo Aditivo\" do Empenho.",
  "severidade": "nao_impeditiva",
  "pagina": 528
 },
 {
  "codigo": "CON674",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica a consistência entre o Empenho, a Licitação e o Contrato",
  "condicao": "Caso o \"Número do Edital de Licitação, Número do Processo/Termo (Dispensa ou Inexigibilidade), ou Código de Registro\" do Empenho seja diferente do informado no Contrato relacionado a mesma Licitação.",
  "severidade": "nao_impeditiva",
  "pagina": 528
 },
 {
  "codigo": "CON689",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica a existência de empenhos vinculados ao FUNDEB - VAAF",
  "condicao": "Caso exista empenho vinculado à fonte de recursos 541 - Transferências do FUNDEB - Complementação da União - VAAF.",
  "severidade": "impeditiva",
  "pagina": 528
 },
 {
  "codigo": "RNE088",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica a existência de Dotação para o empenho Condição:",
  "condicao": "Caso a Dotação informada no Empenho não exista no Crédito Inicial do Orçamento ou nas Alterações Orçamentárias.",
  "severidade": "impeditiva",
  "pagina": 528
 },
 {
  "codigo": "RNE094",
  "modulo": "Execução Orçamentária",
  "fase": "Empenho",
  "descricao": "Verifica a ausência de empenho prévio Condição:",
  "condicao": "Caso o pagamento tenha sido realizado com data anterior ao empenho.",
  "severidade": "nao_impeditiva",
  "pagina": 528
 },
 {
  "codigo": "CON153",
  "modulo": "Atos Jurídicos",
  "fase": "Pré-publicação de editais Contratações e Compras Diretas",
  "descricao": "Verifica a existência do Arquivo Texto com a natureza edital para o Texto Jurídico Para toda licitação, verificar se a tabela Texto Jurídico associado a ela possui um arquivo texto com natureza = 08 (Texto de Edital, Convite, Dispensa ou Inexigibilidade de Licitação.)",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 529
 },
 {
  "codigo": "CON241",
  "modulo": "Atos Jurídicos",
  "fase": "Homologação de licitação ou ratificação de dispensa ou inexigibilidade de licitação",
  "descricao": "Verifica a existência de cotação para processos licitatórios",
  "condicao": "Caso exista ocorrência na tabela Processo Licitatório para modalidade do tipo 1- Convite, 2-Tomada de Preços, 3-Concorrência, 4-Leilão, 5-Concurso, 6-Pregão Presencial e 7-Pregão Eletrônico, com Situação do Processo = homologada, e não exista ocorrência de Cotação para o mesmo Processo Licitatório.",
  "severidade": "impeditiva",
  "pagina": 529
 },
 {
  "codigo": "CON250",
  "modulo": "Atos Jurídicos",
  "fase": "Convênio",
  "descricao": "Verifica a existência do Arquivo Texto com a natureza Plano de Trabalho para Convênio",
  "condicao": "Caso não exista um registro de Documento Convênio com a natureza Plano de Trabalho para Convênio.",
  "severidade": "nao_impeditiva",
  "pagina": 529
 },
 {
  "codigo": "CON253",
  "modulo": "Atos Jurídicos",
  "fase": "Contratos, Aditivos e Apostilas",
  "descricao": "Verifica remessa de \"Situação das Obra\" para contratos de \"Obras e Serviços de Arquitetura e Engenharia\"",
  "condicao": "Caso exista Contrato vinculado a Processo Licitatório cujo objeto seja \"Obras e Serviços de Arquitetura e Engenharia\" e valor do Contrato e Aditivos superior a R$ 330.000,00, e que não tenha ocorrência em Situação Obra Serviço Engenharia.",
  "severidade": "impeditiva",
  "pagina": 529
 },
 {
  "codigo": "CON254",
  "modulo": "Atos Jurídicos",
  "fase": "Homologação de licitação ou ratificação de dispensa ou inexigibilidade de licitação",
  "descricao": "Verifica o valor total previsto para a licitação em relação ao somatório das cotações vencedoras",
  "condicao": "Caso o valor total previsto para a licitação seja menor que 90% do somatório das cotações vencedoras.",
  "severidade": "impeditiva",
  "pagina": 529
 },
 {
  "codigo": "CON256",
  "modulo": "Atos Jurídicos",
  "fase": "Pré-publicação de editais Contratações e Compras Diretas",
  "descricao": "Verifica totalizadores informados de Edital Licitação - Pré-publicação Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase Edital Licitação - Pré-publicação.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 529
 },
 {
  "codigo": "CON257",
  "modulo": "Atos Jurídicos",
  "fase": "Pré-publicação de editais Contratações e Compras Diretas",
  "descricao": "Verifica a composição mínima necessária da Informação/Fase Edital Licitação - Pré-publicação Apura se ao menos foram cadastrados dados sobre Pré-publicação de Editais e Contratações e Compras Diretas para Item de Licitação e Documento Licitação",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 530
 },
 {
  "codigo": "CON258",
  "modulo": "Atos Jurídicos",
  "fase": "Publicação Processo licitatório",
  "descricao": "Verifica totalizadores informados de Edital Licitação - Publicidade Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase Edital Licitação - Publicidade.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 530
 },
 {
  "codigo": "CON259",
  "modulo": "Atos Jurídicos",
  "fase": "Homologação de licitação ou ratificação de dispensa ou inexigibilidade de licitação",
  "descricao": "Verifica totalizadores informados de Edital Licitação - Homologação Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase Edital Licitação - Homologação.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 530
 },
 {
  "codigo": "CON260",
  "modulo": "Atos Jurídicos",
  "fase": "Contratos, Aditivos e Apostilas",
  "descricao": "Verifica totalizadores informados de Contratos Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase Contratos.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 530
 },
 {
  "codigo": "CON261",
  "modulo": "Atos Jurídicos",
  "fase": "Convênio",
  "descricao": "Verifica totalizadores informados de Convênio Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase Convênio.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 530
 },
 {
  "codigo": "CON266",
  "modulo": "Atos Jurídicos",
  "fase": "Compras Diretas: Dispensa e Inexigibilidade de Licitação Pré-publicação de editais",
  "descricao": "Verifica a consistência dos serviços Compras Diretas: Dispensa e Inexigibilidade de Licitação e Pré-publicação de Editais com os Quadros 2 e 3. Verifique se todos os arquivos foram enviados de acordo com as regras estabelecidas nos Quadros 2 e 3 para os serviços de Compras Diretas: Dispensa e Inexigibilidade de Licitação e Pré-publicação de Editais. Observação: No final da mensagem da CON, haverá dois códigos: Rx e Lyy. O código Rx refere-se à regra em validação e pode ser identificado da seguinte forma: • R1 (Regra 1): verifica se todos os arquivos obrigatórios foram enviados. • R2 (Regra 2): verifica se os formatos exigidos dos arquivos foram enviados corretamente. • R3 (Regra 3): verifica se todos os arquivos que exigem assinatura foram assinados. • R4 (Regra 4): verifica se existem outros arquivos fora da lista que não deveriam ter sido enviados.",
  "condicao": "Já o Lyy se refere ao número da linha na planilha que detalha o quadro.",
  "severidade": "impeditiva",
  "pagina": 530
 },
 {
  "codigo": "CON267",
  "modulo": "Atos Jurídicos",
  "fase": "",
  "descricao": "Verifica totalizadores informados de Compras Diretas: Dispensa e Inexigibilidade de Licitação Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase Compras Diretas: Dispensa e Inexigibilidade de Licitação",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 531
 },
 {
  "codigo": "CON268",
  "modulo": "Atos Jurídicos",
  "fase": "Pré-publicação de editais",
  "descricao": "Verifica a consistência do Valor Total Previsto Verifica se a soma do(s) valor(es) do(s) campo(s) Valor Orçado Item multiplicado pela Quantidade do Item Licitado é igual ao Valor Total Previsto.",
  "condicao": "",
  "severidade": "nao_impeditiva",
  "pagina": 531
 },
 {
  "codigo": "CON269",
  "modulo": "Atos Jurídicos",
  "fase": "Pré-publicação de editais Contratações e Compras Diretas",
  "descricao": "Verifica a existência de mais de um arquivo com a mesma Natureza do Arquivo Texto para a remessa Proíbe a remessa de mais de um arquivo com a mesma natureza de arquivo (Tabela 59 – Natureza do Arquivo Texto) para a remessa. Exceções: naturezas iguais a 51 - Comprovante de Publicação, 98 - Anexo de Edital de Licitação e 99 - Outros podem ser enviados múltiplas vezes.",
  "condicao": "",
  "severidade": "nao_impeditiva",
  "pagina": 531
 },
 {
  "codigo": "CON271",
  "modulo": "Atos Jurídicos",
  "fase": "Contratos, Aditivos e Apostilas",
  "descricao": "Verifica a consistência do \"Quantidade do Item Contratado\" e \"Quantidade do Item Licitado\"",
  "condicao": "Caso o Valor do campo \"Quantidade do Item Contratado\" (Contrato) for superior ao valor do campo \"Quantidade do Item Licitado\" (Item de Licitação - Pré-publicação).",
  "severidade": "nao_impeditiva",
  "pagina": 531
 },
 {
  "codigo": "CON272",
  "modulo": "Atos Jurídicos",
  "fase": "Contratos, Aditivos e Apostilas",
  "descricao": "Verifica a consistência do \"Valor Contratado do Item\" e \"Valor Total Cotado do Item\" O valor do campo \"Valor Contratado do Item\" (Contrato) não pode ser superior ao valor do campo \"Valor Total Cotado do Item\" (Homologação) considerando o mesmo \"Código do CIC do Participante, consórcio ou empresa líder\" ou \"Código do CIC do Contratado\". Só se aplica se o Critério de Julgamento (tabela 49) for: 01 - Menor Preço; 02 - Melhor Técnica;",
  "condicao": "03 - Técnica e Preço; 21 - Menor Valor da Tarifa; 26 - Melhor Proposta Técnica, com Preço Fixado no Edital.",
  "severidade": "nao_impeditiva",
  "pagina": 531
 },
 {
  "codigo": "CON273",
  "modulo": "Atos Jurídicos",
  "fase": "Contratos, Aditivos e Apostilas",
  "descricao": "Verifica a consistência do \"Valor do Contrato\" e \"Valor Contratado do Item\"",
  "condicao": "Caso o valor do campo \"Valor do Contrato\" seja diferente da soma dos campos \"Valor Contrato do Item\" (Itens Contratados) para contratos dos tipos \"01 - Por Escopo\" e \"02 - Por Prazo\", \"10 – Aditivo de Acréscimo e/ou Supressão\", \"11 - Prazo\", \"13 – Aditivo de Acréscimo/Supressão e Prazo\", \"16 - Reequilíbrio Econômico-financeiro\" e \"17 - Outros\".",
  "severidade": "nao_impeditiva",
  "pagina": 532
 },
 {
  "codigo": "CON274",
  "modulo": "Atos Jurídicos",
  "fase": "Contratos, Aditivos e Apostilas",
  "descricao": "Verifica se o CPF/CNPJ do Contratado está na lista de CPF/CNPJ das Cotações Para os contratos principais (Tipo \"01 - Por escopo\" ou \"02 - Por prazo\"), se o conteúdo informado no campo “Código do CIC do Contratado” (Contratos) não constar na lista de “Código do CIC do Participante, consórcio ou empresa líder” (Homologação) e o campo \"Indicativo Contratação com CNPJ diferente do homologado\" for \"Não\".",
  "condicao": "",
  "severidade": "nao_impeditiva",
  "pagina": 532
 },
 {
  "codigo": "CON275",
  "modulo": "Atos Jurídicos",
  "fase": "Contratos, Aditivos e Apostilas",
  "descricao": "Verifica consistência de contratos e aditivos",
  "condicao": "Caso ocorra uma das situações: • O Tipo de Contrato ou Aditivo/Apostila seja \"01 - Por escopo\" ou \"02 - Por prazo\" e for enviado ao menos um \"Item Contratado Adicional\". • O Tipo de Aditivo/Apostila seja \"11 - Prazo\", \"12 - Reajuste\",\"15 - Prazo e Reajuste\" ou \"17 - Outros\" e for envido ao menos um \"Item Contratado\". • O Tipo de Aditivo/Apostila seja \"11 - Prazo\", \"12 - Reajuste\",\"15 - Prazo e Reajuste\" ou \"17 - Outros\" e for envido ao menos um \"Item Contratado Adicional\". • O Tipo de Aditivo/Apostila seja \"11 - Prazo\" ou \"17 - Outros\", o contrato principal for \"01 - Por escopo\" e o \"Valor do Contrato\" for diferente de 0. • O Tipo de Aditivo/Apostila seja \"10 - Acréscimo e/ou Supressão\", \"12 - Reajuste\", \"14 - Acréscimo/Supressão e Reajuste\" ou \"17 - Outros\" e a \"Data do Vencimento\" for diferente da \"Data do Vencimento\" do contrato principal. • O Item (Número Sequencial do Item) de um Aditivo possua um Valor unitário do item (Valor Total Contratado do Item dividido por Quantidade do Item Contratado) superior ao Valor unitário do item do contrato principal . Não se aplica ao aditivo tipo \"16 - Reequilíbrio Econômico-financeiro\". • Nos aditivos de acréscimo/supressão (tipos 10, 13, 14 e 18): Se a \"Quantidade do Item Contratado\" adicionada gerar um \"Valor Contratado do Item\" superior ao \"Valor do Contrato\" do contrato principal em 50% ou mais se Tipo do Objeto for \"02 - Obras e Serviços de Arquitetura e Engenharia\" ou em 25% se Tipo do Objeto for diferente de \"02 - Obras e Serviços de Arquitetura e Engenharia\" do \"Valor Contratado do Item\" do contrato principal. • Nos aditivos de acréscimo/supressão (tipos 10, 13, 14 e 18): Se a \"Quantidade do Item Contratado\" subtraída gerar um \"Valor Contratado do Item\" superior a 25% do \"Valor do Contrato\" do contrato principal.",
  "severidade": "nao_impeditiva",
  "pagina": 532
 },
 {
  "codigo": "CON276",
  "modulo": "Atos Jurídicos",
  "fase": "Contratos, Aditivos e Apostilas",
  "descricao": "Verifica o valor dos aditivos de prazo em contratos \"por escopo\"",
  "condicao": "Caso Tipo de Contrato ou Aditivo/Apostila seja “11 - Prazo”, o contrato principal/superior for “01 – Por Escopo” e o campo \"Valor do Contrato\" (Contrato aditivo) não for R$ 0,00. foi absorvida pela CON275, certo (texto em azul acima)? O campo \"Valor do Contrato\" (Contrato) não pode ter valor diferente de R$ 00,00 quando se remete aditivo do tipo “11 - Prazo” (Tabela 107) para Contratos do Tipo “01 – Por Escopo” (Tabela 106)",
  "severidade": "nao_impeditiva",
  "pagina": 533
 },
 {
  "codigo": "CON277",
  "modulo": "Atos Jurídicos",
  "fase": "Contratos, Aditivos e Apostilas",
  "descricao": "Verifica o valor dos aditivos de prazo em contratos \"por prazo\"",
  "condicao": "Caso o tipo de Aditivo/Apostila seja \"11 - Prazo\" e o contrato principal for “02 – Por Prazo”, o campo \"Valor do Contrato\" (Aditivo) não for preenchido de forma proporcional ao prazo adicionado pelo aditivo frente ao valor e à duração iniciais do Contrato principal. Fórmula (compara valor por dia): \"Valor do Contrato\" (Aditivo) / (data de vencimento (Aditivo) - Data de assinatura (Aditivo)) comparado com o \"Valor do Contrato\" (Original) / (data de vencimento (Original) - Data de assinatura (Original)) com tolerância de 5%.",
  "severidade": "nao_impeditiva",
  "pagina": 533
 },
 {
  "codigo": "CON278",
  "modulo": "Atos Jurídicos",
  "fase": "Compras Diretas:",
  "descricao": "Verifica se ao menos um",
  "condicao": "Caso algum documento enviado nos serviços \"Pré-publicação de Editais de Dispensa e Inexigibilidade de Licitação e Pré-publicação de editais assinante do Processo Licitatório ou Contratações e Compras Diretas: Dispensa e Inexigibilidade de Licitação é servidor do município Licitação\" ou \"Contratações e Compras Diretas: Dispensa e Inexigibilidade de Licitação\" não possua ao menos uma assinatura de um servidor do Ente.",
  "severidade": "nao_impeditiva",
  "pagina": 533
 },
 {
  "codigo": "CON279",
  "modulo": "Atos Jurídicos",
  "fase": "Contratos, Aditivos e Apostilas",
  "descricao": "Verifica se o Código do CIC do Contratado é um dos vencedores",
  "condicao": "Caso o conteúdo informado no campo “Código do CIC do Contratado” (Contratos) não constar na lista de “Código do CIC do Participante, consórcio ou empresa líder” (Homologação), a cotação não for vencedora e o campo \"Indicativo Contratação com CNPJ diferente do homologado\" for \"Não\".",
  "severidade": "nao_impeditiva",
  "pagina": 534
 },
 {
  "codigo": "CON280",
  "modulo": "Atos Jurídicos",
  "fase": "Medição do Contrato",
  "descricao": "Verifica o envio de ao menos uma medição no ano/mês para os casos de obrigatoriedade",
  "condicao": "Caso não seja enviado ao menos um registro de medição no ano/mês para os casos de obrigatoriedade definidos no serviço: Medição do Contrato com respectivo arquivo em anexo.",
  "severidade": "nao_impeditiva",
  "pagina": 534
 },
 {
  "codigo": "CON281",
  "modulo": "Atos Jurídicos",
  "fase": "Contratos, Aditivos e Apostilas",
  "descricao": "Verifica a compatibilidade dos campos \"Código do CIC do Contratado\" do Contratos com o mesmo campo do Aditivos e Apostilas",
  "condicao": "Caso o \"Código do CIC do Contratado\" de um Aditivo/Apostila (qualquer tipo) seja diferente do \"Código do CIC do Contratado\" do respectivo Contrato principal e o campo \"Indicativo Contratação com CPF/CNPJ diferente do homologado\" for \"Não\".",
  "severidade": "nao_impeditiva",
  "pagina": 534
 },
 {
  "codigo": "CON282",
  "modulo": "Atos Jurídicos",
  "fase": "Pré-publicação de editais Contratações e Compras Diretas",
  "descricao": "Verifica se o valor do processo licitatório é maior que o orçamento do Ente no ano.",
  "condicao": "Caso o orçamento (soma do valor de crédito - débito da conta 6.2.2.1.X.X.XX.XX) seja inferior ao Valor Total ou Previsto Valor da Dispensa ou Inexigibilidade, quando o Tipo Natureza Licitação for diferente de 3 Credenciamento e a unidade diferente de Consórcio.",
  "severidade": "nao_impeditiva",
  "pagina": 534
 },
 {
  "codigo": "CON283",
  "modulo": "Atos Jurídicos",
  "fase": "Medição do Contrato",
  "descricao": "Verifica o envio de ao menos um Documento de Medição do Contrato",
  "condicao": "Caso exista uma medição e não seja anexado ao menos um Documento do tipo: 60 - Documentos de Medição do Contrato.",
  "severidade": "impeditiva",
  "pagina": 534
 },
 {
  "codigo": "CON083",
  "modulo": "Atos de Pessoal",
  "fase": "Plano de Cargos",
  "descricao": "Verifica a existência de plano de cargos",
  "condicao": "Caso não exista nenhuma ocorrência de Atualização do Cargo ou Função no primeiro mês de funcionamento da Unidade Gestora ou no primeiro mês de funcionamento do e-Sfinge OnLine. Aplicável para Unidades Gestoras dos tipos 01 - Administração Direta, 06 - Tribunal de Justiça, 07 - Assembleia Legislativa, 08 - Ministério Público, 09 - Tribunal de Contas, 11 - Câmara Municipal e 14 - Empresa Estatal Dependente.",
  "severidade": "impeditiva",
  "pagina": 535
 },
 {
  "codigo": "CON084",
  "modulo": "Atos de Pessoal",
  "fase": "Plano de Cargos",
  "descricao": "Verifica a existência de plano de cargos",
  "condicao": "Caso não exista nenhuma ocorrência de Atualização do Cargo ou Função no primeiro mês de funcionamento da Unidade Gestora ou no primeiro mês de funcionamento do e-Sfinge OnLine. Aplicável para Unidades Gestoras dos tipos 02 - Autarquia, 03 - Fundação, 05 - Empresa e 19 - Consórcio Público.",
  "severidade": "nao_impeditiva",
  "pagina": 535
 },
 {
  "codigo": "CON097",
  "modulo": "Atos de Pessoal",
  "fase": "Ingresso Estatutário",
  "descricao": "Idade mínima para o Servidor",
  "condicao": "Caso exista registro de Ingresso Estatutário com data de nascimento do servidor menor que 18 anos, na data da posse.",
  "severidade": "nao_impeditiva",
  "pagina": 535
 },
 {
  "codigo": "CON098",
  "modulo": "Atos de Pessoal",
  "fase": "Dados Funcionais do Agente Público Ativo",
  "descricao": "Jornada de trabalho semanal",
  "condicao": "Caso a jornada de trabalho semanal informada em \"Dados Funcionais do Agente Público Ativo”, seja superior a 60 horas em cada vínculo (matrícula) do servidor",
  "severidade": "nao_impeditiva",
  "pagina": 535
 },
 {
  "codigo": "CON099",
  "modulo": "Atos de Pessoal",
  "fase": "Dados Funcionais do Agente Público Ativo",
  "descricao": "Cargo comissionado com vínculo ativo",
  "condicao": "Caso exista ocorrência de servidores cadastrados nos tipos de vínculo com códigos 02 ou 04 (tabela 103) e que ocupam cargo comissionado \"puro\" (código 05 da tabela 103), na mesma Unidade Gestora, mantendo o vínculo anterior.",
  "severidade": "nao_impeditiva",
  "pagina": 535
 },
 {
  "codigo": "CON103",
  "modulo": "Atos de Pessoal",
  "fase": "Folha de Pagamento",
  "descricao": "Verifica a existência de folha de pagamento para Agente Público Ativo que está afastado ou com extinção de vínculo",
  "condicao": "Caso exista folha de pagamento para Agente Público Ativo cuja última movimentação informada em \"Dados Funcionais do Agente Público Ativo\" é diferente de qualquer uma das situações elencadas abaixo: 1. Grupo Movimentação = 1 Ingressos, e Tipo de Movimentação <> 5; 2. Grupo Movimentação = 1 Ingresso, e Tipo de Movimentação = 5, e Tipo de Ônus = 2 ou 4; 3. Grupo Movimentação = 2 Afastamentos/Licenças/Cessões/Disposições – Início, e Tipo de Movimentação = 8, 9, 10 ou 26, e Tipo de Ônus = 1, 3 ou 4; 4. Grupo Movimentação = 2 Afastamentos/Licenças/Cessões/Disposições – Início, e Tipo de Movimentação = 7, 16, 28 ou 29); 5. Grupo Movimentação = 3 Afastamentos/Licenças/Cessões/Disposições – Término, e Data do Último Movimento < Data Final do Mês da Folha; 6. Grupo Movimentação = 3 Afastamentos/Licenças/Cessões/Disposições – Término, e Data do Último Movimento = Data Final do Mês da Folha, e (Tipo de Movimentação = 13, 14, 15 ou 27 e Tipo de Ônus = 1, 3 ou 4) ou (Tipo de Movimentação = 12 ou 17); 7. Grupo Movimentação = 4 Extinção de Vínculo, e Data do Último Movimento > Data Inicial do Mês da Folha.",
  "severidade": "nao_impeditiva",
  "pagina": 536
 },
 {
  "codigo": "CON104",
  "modulo": "Atos de Pessoal",
  "fase": "Folha de Pagamento",
  "descricao": "Verifica a existência de folha de pagamento para Agente Público Inativo com extinção de vínculo",
  "condicao": "Caso ocorrer folha de pagamento para Agente Público Inativo com registro em \"Dados do Vínculo de Inativo\" indicando extinção do vínculo.",
  "severidade": "nao_impeditiva",
  "pagina": 536
 },
 {
  "codigo": "CON105",
  "modulo": "Atos de Pessoal",
  "fase": "Folha de Pagamento",
  "descricao": "Verifica a existência de folha de pagamento para Pensionista com extinção de vínculo",
  "condicao": "Caso ocorrer folha de pagamento para Pensionista com registro em \"Dados do Vínculo de Pensionista\" indicando extinção do vínculo.",
  "severidade": "nao_impeditiva",
  "pagina": 536
 },
 {
  "codigo": "CON106",
  "modulo": "Atos de Pessoal",
  "fase": "Ingresso Estatutário",
  "descricao": "Data da Posse em relação à Data da Homologação do Resultado do Concurso",
  "condicao": "Caso a Data da Posse (ou Alteração da Posse para o tipo de alteração 7) seja anterior à Data da Homologação do Resultado do Concurso.",
  "severidade": "impeditiva",
  "pagina": 536
 },
 {
  "codigo": "CON107",
  "modulo": "Atos de Pessoal",
  "fase": "Ingresso Estatutário",
  "descricao": "Data do Laudo Saúde em relação à Data da Posse ou Data da Prorrogação da Posse, quando aplicável",
  "condicao": "Caso a Data do Laudo Saúde seja posterior à Data da Posse ou Data da Prorrogação da Posse (Alteração Posse para o tipo de alteração 7), quando aplicável.",
  "severidade": "impeditiva",
  "pagina": 537
 },
 {
  "codigo": "CON108",
  "modulo": "Atos de Pessoal",
  "fase": "Ingresso Estatutário",
  "descricao": "Data da Declaração de Bens em relação à Data da Posse ou Data da Prorrogação da Posse, quando aplicável",
  "condicao": "Caso a Data da Declaração de Bens seja posterior à Data da Posse ou Data da Prorrogação da Posse (Alteração Posse para o tipo de alteração 7), quando aplicável.",
  "severidade": "impeditiva",
  "pagina": 537
 },
 {
  "codigo": "CON109",
  "modulo": "Atos de Pessoal",
  "fase": "Ingresso Estatutário",
  "descricao": "Data de Admissão ou Nomeação em relação à Data da Validade do Concurso mais Data Prorrogável do Concurso, quando aplicável",
  "condicao": "Caso a Data do Ato de Admissão ou Nomeação seja posterior à Data da Validade do Concurso mais a Data Prorrogável do Concurso, quando aplicável.",
  "severidade": "nao_impeditiva",
  "pagina": 537
 },
 {
  "codigo": "CON110",
  "modulo": "Atos de Pessoal",
  "fase": "Ingresso Estatutário",
  "descricao": "Data de Admissão ou Nomeação em relação à Data de Homologação do Resultado do Concurso",
  "condicao": "Caso a Data do Ato de Admissão ou Nomeação seja anterior à Data da Homologação do Resultado do Concurso.",
  "severidade": "impeditiva",
  "pagina": 537
 },
 {
  "codigo": "CON111",
  "modulo": "Atos de Pessoal",
  "fase": "Prorrogação do Concurso",
  "descricao": "Data de Prorrogação do Concurso em relação à Data da Validade do Concurso",
  "condicao": "Caso a Data de Prorrogação do Concurso seja posterior à Data da Validade do Concurso .",
  "severidade": "nao_impeditiva",
  "pagina": 537
 },
 {
  "codigo": "CON112",
  "modulo": "Atos de Pessoal",
  "fase": "Ingresso Estatutário",
  "descricao": "Data do efetivo exercício em relação à data da posse",
  "condicao": "Caso a data do efetivo exercício seja inferior à data da posse .",
  "severidade": "impeditiva",
  "pagina": 537
 },
 {
  "codigo": "CON113",
  "modulo": "Atos de Pessoal",
  "fase": "Concurso/Processo Seletivo",
  "descricao": "Verifica o quantitativo de vagas destinadas às pessoas com deficiência",
  "condicao": "Caso o edital não possua um limite mínimo de 5% ou um limite máximo de 20% das vagas destinadas às pessoas com deficiência.",
  "severidade": "nao_impeditiva",
  "pagina": 537
 },
 {
  "codigo": "CON114",
  "modulo": "Atos de Pessoal",
  "fase": "Parecer do Controle Interno",
  "descricao": "Consistência do Parecer do Controle Interno",
  "condicao": "Caso exista, para um mesmo ato e matrícula, tipos de parecer igual a 1 e 2, ou exista a combinação dos tipos 3 a 14, também para o mesmo ato e matrícula.",
  "severidade": "impeditiva",
  "pagina": 538
 },
 {
  "codigo": "CON115",
  "modulo": "Atos de Pessoal",
  "fase": "Resultado do Concurso",
  "descricao": "Ordem de classificação dos aprovados no concurso",
  "condicao": "Caso a lista dos aprovados em um concurso não respeite a ordem de classificação informada. Porém, quando houver indicação de cláusula de barreira para uma especialidade do concurso, será possível informar um candidato aprovado em uma reserva de vagas especial, para esta especialidade, e que não foi classificado na lista geral.",
  "severidade": "impeditiva",
  "pagina": 538
 },
 {
  "codigo": "CON116",
  "modulo": "Atos de Pessoal",
  "fase": "Ingresso Estatutário",
  "descricao": "Admissão de servidor em cargo diverso do qual logrou aprovação em concurso público",
  "condicao": "Caso o registro de admissão não esteja condizente ao cargo que o servidor prestou concurso público.",
  "severidade": "impeditiva",
  "pagina": 538
 },
 {
  "codigo": "CON117",
  "modulo": "Atos de Pessoal",
  "fase": "Ingresso Estatutário",
  "descricao": "Extrapolação de admissão superior ao número de aprovados",
  "condicao": "Caso exista extrapolação de admissões em relação aos aprovados no concurso/processo seletivo.",
  "severidade": "nao_impeditiva",
  "pagina": 538
 },
 {
  "codigo": "CON118",
  "modulo": "Atos de Pessoal",
  "fase": "Prorrogação do Concurso",
  "descricao": "Data limite da prorrogação superior ao prazo de validade do concurso",
  "condicao": "Caso a data de validade do Concurso, após a sua prorrogação, seja superior a 2 anos.",
  "severidade": "nao_impeditiva",
  "pagina": 538
 },
 {
  "codigo": "CON119",
  "modulo": "Atos de Pessoal",
  "fase": "Ingresso Emprego Público",
  "descricao": "Contratação de servidor em emprego público diverso do qual logrou aprovação em concurso público",
  "condicao": "Caso o registro da admissão não esteja condizente ao emprego que o servidor prestou concurso público (art. 37, II, CF), ou processo seletivo público (art. 198, § 4º, CF) - este último relativo aos agentes comunitários de saúde admitidos em caráter permanente para os contratos de trabalho a partir de Set/2025.",
  "severidade": "impeditiva",
  "pagina": 538
 },
 {
  "codigo": "CON150",
  "modulo": "Atos de Pessoal",
  "fase": "Ingresso Emprego Público/Contratação Temporária",
  "descricao": "Idade do servidor em sua contratação temporária",
  "condicao": "Caso o servidor possua idade inferior a 18 anos no momento de sua contratação. Para estagiários, verifica idade inferior a 16 anos.",
  "severidade": "nao_impeditiva",
  "pagina": 538
 },
 {
  "codigo": "CON152",
  "modulo": "Atos de Pessoal",
  "fase": "Quadro de Vagas",
  "descricao": "Existência do Quadro de Vagas para todos os cargos ativos",
  "condicao": "Caso existam cargos ativos dos tipos \"Cargo efetivo\", \"Cargo Comissionado\", \"Emprego Público ou Contratação por tempo determinado\", \"Estagiário\" ou \"Agente Político\" e não exista o quadro de vagas informado para o mês.",
  "severidade": "impeditiva",
  "pagina": 538
 },
 {
  "codigo": "CON156",
  "modulo": "Atos de Pessoal",
  "fase": "Parecer do Controle Interno",
  "descricao": "Verifica a existência de parecer do controle interno para Ingresso Estatutário",
  "condicao": "Caso não tenha sido informado Parecer do Controle Interno para Ingresso Estatutário de Cargo Efetivo no prazo de 60 dias após o efetivo exercício no cargo.",
  "severidade": "impeditiva",
  "pagina": 539
 },
 {
  "codigo": "CON157",
  "modulo": "Atos de Pessoal",
  "fase": "Parecer do Controle Interno",
  "descricao": "Verifica a existência de parecer do controle interno para Contratação por Tempo Determinado",
  "condicao": "Caso não tenha sido informado Parecer do Controle Interno para Contratação por Tempo Determinado no prazo de 60 dias após o início da vigência do ato (ou contrato, quando da ausência do ato).",
  "severidade": "nao_impeditiva",
  "pagina": 539
 },
 {
  "codigo": "CON190",
  "modulo": "Atos de Pessoal",
  "fase": "Ingresso Estatutário, Emprego Público e Contratação Temporária",
  "descricao": "Verifica a ocorrência de Ingresso (Admissão ou Contratação) sem o respectiva registro em Dados Funcionais",
  "condicao": "Caso exista ocorrência, para uma Matrícula/CPF, do Ato de Admissão ou Contratação sem o respectivo registro em Dados Funcionais do Agente Público Ativo.",
  "severidade": "nao_impeditiva",
  "pagina": 539
 },
 {
  "codigo": "CON191",
  "modulo": "Atos de Pessoal",
  "fase": "Ingresso Estatutário, Emprego Público e Contratação Temporária",
  "descricao": "Verifica a existência de mais de um Ingresso (Admissão ou Contratação) para uma mesma matrícula e mesmo cargo",
  "condicao": "Caso exista a ocorrência, para uma mesma Matrícula e mesmo Cargo, de mais de um Ato de Admissão ou Contratação.",
  "severidade": "nao_impeditiva",
  "pagina": 539
 },
 {
  "codigo": "CON192",
  "modulo": "Atos de Pessoal",
  "fase": "Dados Funcionais do Agente Público Ativo",
  "descricao": "Verifica a consistência entre o Tipo de Cargo e o Tipo de Vínculo",
  "condicao": "Caso o Tipo de Cargo seja incompatível com o Tipo de Vínculo informado nos Dados Funcionais do Agente Público Ativo. A compatibilidade esperada é a seguinte: Tipo de Cargo 1 com Tipos de Vínculo 1, 2 ou 3; Tipo de Cargo 2 com Tipos de Vínculo 5, 6 ou 18; Tipo de Cargo 3 com Tipo de Vínculo 4; Tipo de Cargo 4 com Tipo de Vínculo 7; Tipo de Cargo 5 com Tipo de Vínculo 8; Tipo de Cargo 6 com Tipos de Vínculo 9, 10, 15, 16 ou 18; Tipo de Cargo 7 com Tipos de Vínculo 5, 6 ou 18 Tipo de Cargo 8 com Tipo de Vínculo 11; Tipo de Cargo 9 com Tipo de Vínculo 13; Tipo de Cargo 10 com Tipo de Vínculo 17; Tipo de Cargo 11 com Tipo de Vínculo 19;",
  "severidade": "nao_impeditiva",
  "pagina": 539
 },
 {
  "codigo": "CON700",
  "modulo": "Atos de Pessoal",
  "fase": "Folha de Pagamento",
  "descricao": "Verifica a consistência entre o somatório da folha de pagamento e a movimentação contábil da despesa de pessoal Aplicável para todas as Unidades Gestoras, exceto Associações e Empresas.",
  "condicao": "Valor 1: Obter o valor total dos componentes da Folha de Pagamento com as especificações 01 e 02 (Proventos), conforme Tabela 74. Valor 2: Obter o valor total dos componentes com especificação 07, 12, 13 e 14 (Descontos), conforme Tabela 74. Valor 3: Obter o valor total da liquidação (liquidação bruta menos estornos) dos empenhos relacionados ao Grupo Natureza Despesa 1 - Pessoal e Encargos Sociais, Modalidade de Aplicação 90 - Aplicações Diretas, e Elementos de Despesa 01, 03, 04 (exceto 04.15), 08, 11, 16, 92 (exceto 92.07, 92.13, 92.91, 92.96) ou 94. Valor 4: Obter o valor dos créditos menos os débitos com o tipo de movimento 2 - movimento mensal (sem considerar os estornos) da conta contábil 8.6.3.3.1 - DESPESA COM PESSOAL NÃO EXECUTADA ORÇAMENTARIAMENTE, cujo detalhamento da conta corrente contenha as seguintes informações: Categoria Econômica 3; Grupo Natureza Despesa 1; Modalidade de Aplicação 90; Elemento de Despesa 01, 03, 04, 08, 11, 16, 92 ou 94. Valor Final: Se Valor 1 ( - ) Valor 2 for diferente de Valor 3 ( + ) Valor 4 Obs. 1: A validação na Prefeitura é efetuada de forma agrupada para as Unidades Gestoras dos tipos 01 (Prefeitura) e 04 (Fundos), além dos tipos 02 (Autarquias) e 03 (Fundações), estes dois últimos desde que vinculados ao RPPS do município. Obs. 2: A validação para as demais Unidades Gestoras é efetuada de forma individualizada.",
  "severidade": "nao_impeditiva",
  "pagina": 540
 },
 {
  "codigo": "CON701",
  "modulo": "Atos de Pessoal",
  "fase": "Folha de Pagamento",
  "descricao": "Verifica se os valores de proventos são iguais ou superiores aos valores dos descontos na Folha de Pagamento",
  "condicao": "Validação executada para cada Matrícula num determinado Ano/Mês. Caso o somatório das rubricas da Folha de Pagamento com indicativo de Provento seja menor que as rubricas com indicativo de Desconto. Aplicável para todas as Unidades Gestoras, exceto Associações.",
  "severidade": "impeditiva",
  "pagina": 540
 },
 {
  "codigo": "CON702",
  "modulo": "Atos de Pessoal",
  "fase": "Folha de Pagamento",
  "descricao": "Verifica a ocorrência de vereadores na folha de pagamento da Câmara Municipal",
  "condicao": "Caso não haja ocorrência de Folha de Pagamento de agente público com tipo de vínculo 9, 15 ou 16. Aplicável para Unidade Gestora da Câmara Municipal e somente para folha de pagamento do tipo 1 - Normal.",
  "severidade": "impeditiva",
  "pagina": 540
 },
 {
  "codigo": "CON703",
  "modulo": "Atos de Pessoal",
  "fase": "Folha de Pagamento",
  "descricao": "Verifica a ocorrência de dados de Folha de Pagamento em Unidade Gestora do tipo \"Fundo\"",
  "condicao": "Caso haja ocorrência de Folha de Pagamento em Unidade Gestora do tipo 4 - Fundo (tabela 48).",
  "severidade": "nao_impeditiva",
  "pagina": 541
 },
 {
  "codigo": "CON704",
  "modulo": "Atos de Pessoal",
  "fase": "Folha de Pagamento",
  "descricao": "Verifica a ocorrência de folha de pagamento sem informação de dados de agente público, inativo ou pensionista",
  "condicao": "Caso haja ocorrência de dados de um CPF/Matrícula na Folha de Pagamento, mas sem o respectivo registro em Dados Funcionais Agente Público Ativo, Dados do Vínculo de Inativo, ou Dados do Vínculo de Pensionista.",
  "severidade": "impeditiva",
  "pagina": 541
 },
 {
  "codigo": "CON705",
  "modulo": "Atos de Pessoal",
  "fase": "Dados Funcionais do Agente Público Ativo",
  "descricao": "Verifica a ausência de informação de desligamento de vínculo quando houver ausência de informação de folha de pagamento",
  "condicao": "Caso a última ocorrência de dados por CPF/Matrícula nos Dados Funcionais do Agente Público Ativo tenha tipo de movimentação diferente de 6, 19, 20, 21, 22, 23 ou 24 (tabela 104) ou tipo de ônus diferente de 2 (tabela 102); Dados do Vínculo de Inativo com vínculo diferente de 90 (tabela 79); Dados do Vínculo de Pensionista com vínculo diferente de 90 (tabela 80), cuja correspondente matrícula/CPF não contenha registro de folha de pagamento.",
  "severidade": "nao_impeditiva",
  "pagina": 541
 },
 {
  "codigo": "CON707",
  "modulo": "Atos de Pessoal",
  "fase": "Folha de Pagamento",
  "descricao": "Verifica a ocorrência de Folha de Pagamento fora do intervalo compreendido entre os meses de janeiro e dezembro",
  "condicao": "Caso haja registro de CPF/Matrícula na Folha de Pagamento com Ano/Mês da folha que não esteja compreendido no intervalo de \"AAAA01\" até \"AAAA12\".",
  "severidade": "impeditiva",
  "pagina": 541
 },
 {
  "codigo": "CON708",
  "modulo": "Atos de Pessoal",
  "fase": "Dados Funcionais do Agente Público Ativo",
  "descricao": "Verifica a ocorrência de Dados Funcionais de Agente Público Ativo sem prévio Registro de Admissão ou Contratação",
  "condicao": "Caso haja ocorrência, para uma Matrícula/CPF, de Dados Funcionais do Agente Público Ativo com movimento de ingresso a partir de 01/09/2021, mas sem registro de Ato de Admissão ou Contratação.",
  "severidade": "impeditiva",
  "pagina": 541
 },
 {
  "codigo": "CON709",
  "modulo": "Atos de Pessoal",
  "fase": "Folha de Pagamento",
  "descricao": "Verifica a inexistência de informação de cargos comissionados na Folha de Pagamento",
  "condicao": "Caso não exista registro de Folha de Pagamento para CPF/Matrícula vinculado ao tipo de vínculo igual a 05 (tabela 103) dos Dados Funcionais do Agente Público Ativo. Na esfera Estadual, aplicável ao Ministério Público, Tribunal de Justiça e Assembleia Legislativa. Na esfera Municipal, aplicável à Prefeitura e à Câmara Municipal.",
  "severidade": "nao_impeditiva",
  "pagina": 541
 },
 {
  "codigo": "CON712",
  "modulo": "Atos de Pessoal",
  "fase": "Atualização Cargo/Função",
  "descricao": "Verifica totalizadores informados em Atualização Cargo/Função Apura a quantidade de registros cadastrados nas tabelas envolvidas com Atualização Cargo/Função, conforme especificado na seção de Totalizadores do layout correspondente.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 542
 },
 {
  "codigo": "CON713",
  "modulo": "Atos de Pessoal",
  "fase": "Quadro de Vagas",
  "descricao": "Verifica totalizadores informados em Quadro de Vagas Apura a quantidade de registros cadastrados nas tabelas relacionadas ao Quadro de Vagas, conforme especificado na seção de Totalizadores do layout correspondente.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 542
 },
 {
  "codigo": "CON714",
  "modulo": "Atos de Pessoal",
  "fase": "Concurso/Processo Seletivo",
  "descricao": "Verifica totalizadores informados em Concurso/Processo Seletivo Apura a quantidade de registros cadastrados nas tabelas relacionadas a Concurso/Processo Seletivo, conforme especificado na seção de Totalizadores do layout correspondente.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 542
 },
 {
  "codigo": "CON715",
  "modulo": "Atos de Pessoal",
  "fase": "Alteração/Desistência da Posse",
  "descricao": "Verifica totalizadores informados em Alteração/Desistência da Posse Apura a quantidade de registros cadastrados nas tabelas relacionadas a Alteração/Desistência da Posse, conforme especificado na seção de Totalizadores do layout correspondente.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 542
 },
 {
  "codigo": "CON716",
  "modulo": "Atos de Pessoal",
  "fase": "Identificação de Agente Público Ativo/Inativo e Pensionista",
  "descricao": "Verifica totalizadores informados em Identificação de Agente Público Ativo/Inativo e Pensionista Apura a quantidade de registros cadastrados nas tabelas relacionadas a Identificação de Agente Público Ativo/Inativo e Pensionista, conforme especificado na seção de Totalizadores do layout correspondente.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 542
 },
 {
  "codigo": "CON717",
  "modulo": "Atos de Pessoal",
  "fase": "Dados Funcionais do Agente Público Ativo",
  "descricao": "Verifica totalizadores informados em Dados Funcionais do Agente Público Ativo Apura a quantidade de registros cadastrados nas tabelas relacionadas a Dados Funcionais do Agente Público Ativo, conforme especificado na seção de Totalizadores do layout correspondente.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 542
 },
 {
  "codigo": "CON718",
  "modulo": "Atos de Pessoal",
  "fase": "Dados Vínculo Inativo",
  "descricao": "Verifica totalizadores informados em Dados Vínculo Inativo Apura a quantidade de registros cadastrados nas tabelas relacionadas a Dados Vínculo Inativo, conforme especificado na seção de Totalizadores do layout correspondente.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 542
 },
 {
  "codigo": "CON719",
  "modulo": "Atos de Pessoal",
  "fase": "Dados Vínculo Pensionista",
  "descricao": "Verifica totalizadores informados em Dados Vínculo Pensionista Apura a quantidade de registros cadastrados nas tabelas relacionadas a Dados Vínculo Pensionista, conforme especificado na seção de Totalizadores do layout correspondente.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 542
 },
 {
  "codigo": "CON720",
  "modulo": "Atos de Pessoal",
  "fase": "Componentes da Folha de Pagamento",
  "descricao": "Verifica totalizadores informados em Componentes da Folha de Pagamento Apura a quantidade de registros cadastrados nas tabelas relacionadas a Componentes da Folha de Pagamento, conforme especificado na seção de Totalizadores do layout correspondente.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 543
 },
 {
  "codigo": "CON721",
  "modulo": "Atos de Pessoal",
  "fase": "Folha de Pagamento",
  "descricao": "Verifica totalizadores informados em Folha de Pagamento Apura a quantidade de registros cadastrados nas tabelas relacionadas a Folha de Pagamento, conforme especificado na seção de Totalizadores do layout correspondente.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 543
 },
 {
  "codigo": "CON723",
  "modulo": "Atos de Pessoal",
  "fase": "Dados Funcionais do Agente Público Ativo",
  "descricao": "Verifica a ausência de folha de pagamento para Agente Público Ativo que não está afastado ou sem extinção de vínculo",
  "condicao": "Caso não exista folha de pagamento para Agente Público Ativo cuja última movimentação informada em \"Dados Funcionais do Agente Público Ativo\" esteja contemplada numa das situações elencadas abaixo: 1. Grupo Movimentação = 1 Ingressos, e Tipo de Movimentação <> 5; 2. Grupo Movimentação = 1 Ingresso, e Tipo de Movimentação = 5, e Tipo de Ônus = 2 ou 4; 3. Grupo Movimentação = 2 Afastamentos/Licenças/Cessões/Disposições – Início, e Tipo de Movimentação = 8, 9, 10 ou 26, e Tipo de Ônus = 1, 3 ou 4; 4. Grupo Movimentação = 2 Afastamentos/Licenças/Cessões/Disposições – Início, e Tipo de Movimentação = 7, 16, 28 ou 29); 5. Grupo Movimentação = 3 Afastamentos/Licenças/Cessões/Disposições – Término, e Data do Último Movimento < Data Final do Mês da Folha; 6. Grupo Movimentação = 3 Afastamentos/Licenças/Cessões/Disposições – Término, e Data do Último Movimento = Data Final do Mês da Folha, e (Tipo de Movimentação = 13, 14, 15 ou 27 e Tipo de Ônus = 1, 3 ou 4) ou (Tipo de Movimentação = 12 ou 17); 7. Grupo Movimentação = 4 Extinção de Vínculo, e Data do Último Movimento > Data Inicial do Mês da Folha.",
  "severidade": "nao_impeditiva",
  "pagina": 543
 },
 {
  "codigo": "CON724",
  "modulo": "Atos de Pessoal",
  "fase": "Dados do Vínculo de Inativo",
  "descricao": "Verifica a ausência de folha de pagamento para Agente Público Inativo que não possui extinção de vínculo",
  "condicao": "Caso a quantidade de Agentes Públicos Inativos informados em \"Dados do Vínculo de Inativo\", com último vínculo cadastrado igual a 01, 02 e 03 (tabela 79), seja diferente da quantidade de agentes com folha de pagamento.",
  "severidade": "nao_impeditiva",
  "pagina": 543
 },
 {
  "codigo": "CON725",
  "modulo": "Atos de Pessoal",
  "fase": "Dados do Vínculo de Pensionista",
  "descricao": "Verifica a ausência de folha de pagamento para Pensionista que não possui extinção de vínculo",
  "condicao": "Caso a quantidade de Pensionistas informados em \"Dados do Vínculo de Pensionista\", com último vínculo cadastrado igual a 01 e 02 (tabela 80), seja diferente da quantidade de pensionistas com folha de pagamento.",
  "severidade": "nao_impeditiva",
  "pagina": 544
 },
 {
  "codigo": "CON726",
  "modulo": "Atos de Pessoal",
  "fase": "Folha de Pagamento",
  "descricao": "Verifica a inexistência de Folha de Pagamento do tipo “Normal - Ativos” para cada mês do ano",
  "condicao": "Caso não exista folha de pagamento do tipo \"01 - Normal (Agente Público Ativo)\" ou \"05 - Rescisão (Agente Público Ativo)\", no mês. Obs.: Severidade Impeditiva para Prefeituras e Câmaras, e severidade Alerta para demais Unidades Gestoras.",
  "severidade": "impeditiva",
  "pagina": 544
 },
 {
  "codigo": "CON728",
  "modulo": "Atos de Pessoal",
  "fase": "Dados Funcionais do Agente Público Ativo",
  "descricao": "Verifica a consistência entre os cargos em Dados Funcionais do Agente Público Ativo e Ingressos Estatutário e CLT/Emprego Público",
  "condicao": "Caso o cargo informado em Dados Funcionais do Agente Público Ativo, para o movimento de ingresso (tipo de movimento = 1 - Admissão /Contratação), seja diferente do cargo informado no respectivo ato de ingresso (Ingresso Estatutário para cargos do tipo 1 -Efetivo, ou Ingresso Emprego Público/CLT para cargos do tipo 3 - Emprego Público ou 4 - Contratação).",
  "severidade": "nao_impeditiva",
  "pagina": 544
 },
 {
  "codigo": "CON729",
  "modulo": "Atos de Pessoal",
  "fase": "Ingresso Emprego Público/Contratação Temporária",
  "descricao": "Verifica a indicação de concurso/processo seletivo em contratação do servidor",
  "condicao": "Caso ato de ingresso em Emprego Público ou Contratação Temporária não indique o concurso/processo seletivo e resultado de concurso.",
  "severidade": "nao_impeditiva",
  "pagina": 544
 },
 {
  "codigo": "CON742",
  "modulo": "Atos de Pessoal",
  "fase": "Edital de Concurso/Processo Seletivo",
  "descricao": "Verifica totalizadores informados em Edital de Concurso/Processo Seletivo Apura a quantidade de registros cadastrados nas tabelas relacionadas a Edital de Concurso/Processo Seletivo, conforme especificado na seção de Totalizadores do layout correspondente.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 544
 },
 {
  "codigo": "CON743",
  "modulo": "Atos de Pessoal",
  "fase": "Convocação do Concurso/Processo Seletivo",
  "descricao": "Verifica totalizadores informados em Convocação do Concurso/Processo Seletivo Apura a quantidade de registros cadastrados nas tabelas relacionadas a Edital de Concurso/Processo Seletivo, conforme especificado na seção de Totalizadores do layout correspondente.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 544
 },
 {
  "codigo": "CON744",
  "modulo": "Atos de Pessoal",
  "fase": "Ingresso Estatutário, Emprego Público e Contratação Temporária",
  "descricao": "Verifica atos de admissão e contratação com registros em Alteração da Posse",
  "condicao": "Caso exista ato de admissão ou contratação para um servidor em que foi registrado alteração da posse com tipo de alteração diferente de 2 e 7 (Tabela 99). 2 - Final de Fila (se houver previsão no edital) 7 - Prorrogação por motivo de saúde",
  "severidade": "impeditiva",
  "pagina": 544
 },
 {
  "codigo": "CON776",
  "modulo": "Atos de Pessoal",
  "fase": "a partir de Set/2025 Folha de Pagamento",
  "descricao": "Verifica o envio de Folha de Pagamento associada a Componentes da Folha sem indicação de Especificação da Natureza da Rubrica eSocial",
  "condicao": "Caso a folha de pagamento contenha componentes sem a indicação da Especificação da Natureza da Rubrica eSocial.",
  "severidade": "impeditiva",
  "pagina": 544
 },
 {
  "codigo": "CON814",
  "modulo": "Atos de Pessoal",
  "fase": "Folha de Pagamento",
  "descricao": "Verifica regras de ratificação da remessa na Prefeitura",
  "condicao": "Caso a ratificação do módulo Atos de Pessoal, na Prefeitura, seja efetuada antes da ratificação do módulo, no RPPS.",
  "severidade": "impeditiva",
  "pagina": 545
 },
 {
  "codigo": "CON815",
  "modulo": "Atos de Pessoal",
  "fase": "Folha de Pagamento",
  "descricao": "Verifica regras de cancelamento da ratificação no RPPS",
  "condicao": "Caso o cancelamento da ratificação do módulo Atos de Pessoal, no RPPS, seja efetuado sem o respectivo cancelamento da ratificação, na Prefeitura.",
  "severidade": "impeditiva",
  "pagina": 545
 },
 {
  "codigo": "CON139",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a contabilização da despesa empenhada",
  "condicao": "Valor 1: Obter o saldo das contas contábeis 6.2.2.1.3.01.00 (Crédito empenhado a liquidar), 6.2.2.1.3.02.00 (Crédito empenhado em liquidação), 6.2.2.1.3.03.00 (Crédito empenhado liquidado a pagar) e 6.2.2.1.3.04.00 (Crédito empenhado liquidado pago), para o tipo de movimento contábil 02 (movimento mensal). Valor 2: Apurar, para o ano atual, a soma do Valor Empenhado menos o Estorno de Empenho. Valor Final: Se Valor 1 for diferente do Valor 2.",
  "severidade": "impeditiva",
  "pagina": 546
 },
 {
  "codigo": "CON141",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a contabilização da despesa empenhada e não liquidada",
  "condicao": "Valor 1: Obter Valor Empenho = somatório dos empenhos ( - ) somatório dos estornos de empenhos. Valor 2: Obter Valor Liquidação = somatório das liquidações ( - ) somatório dos estornos de liquidações. Valor 3: Valor Não Liquidado = Valor 1 ( - ) Valor 2. Valor 4: Obter Saldo Empenhado Não Liquidado = somatório dos lançamentos contábeis a crédito menos o somatório dos lançamentos contábeis a débito das contas contábeis 6.2.2.1.3.01.00 (Crédito empenhado a liquidar) e 6.2.2.1.3.02.00 (Crédito empenhado em liquidação), para o tipo de movimento contábil 02 (movimento mensal). Valor Final: Se Valor 3 for diferente do Valor 4.",
  "severidade": "impeditiva",
  "pagina": 546
 },
 {
  "codigo": "CON142",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica se a dotação apontada no Empenho foi contabilizada como Crédito Disponível",
  "condicao": "Para cada empenho do mês, verificar se a dotação foi contabilizada na conta 6.2.2.1.1.00.00 (Crédito Disponível). Se o conjunto (Unidade Orçamentária + Tipo Ação + Projeto/Atividade + Categoria Econômica + Grupo Natureza Despesa + Modalidade Aplicação + Grupo Destinação Recursos + Fonte de Recursos), apontado em qualquer empenho do mês, não encontrar correspondência no detalhamento de conta corrente da conta contábil 6.2.2.1.1.00.00 (Crédito Disponível) de qualquer mês do ano atual.",
  "severidade": "impeditiva",
  "pagina": 547
 },
 {
  "codigo": "CON145",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica o balanceamento dos lançamentos contábeis",
  "condicao": "Caso a soma dos valores de lançamentos contábeis do tipo devedor seja diferente da soma dos valores de lançamentos do tipo credor para o mesmo Número de Controle e Data de Lançamento.",
  "severidade": "impeditiva",
  "pagina": 547
 },
 {
  "codigo": "CON146",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica o balanceamento dos movimentos contábeis de abertura e encerramento de exercício",
  "condicao": "Caso a soma do valor a Débito (tipo de lançamento devedor) seja diferente da soma do valor a Crédito (tipo de lançamento credor) para o mesmo Tipo de Movimento Contábil.",
  "severidade": "impeditiva",
  "pagina": 547
 },
 {
  "codigo": "CON147",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a existência de lançamento contábil",
  "condicao": "Caso não exista ocorrência de lançamentos contábeis no mês.",
  "severidade": "nao_impeditiva",
  "pagina": 547
 },
 {
  "codigo": "CON148",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica o balanceamento dos lançamentos contábeis Natureza da Informação Patrimonial: Classes 1 - Ativo; 2 - Passivo; 3 - Variação Patrimonial Diminutiva; e 4 - Variação Patrimonial Aumentativa. Natureza da Informação Orçamentária: Classes 5 - Controles da Aprovação do Planejamento e Orçamento; e 6 - Controles da Aprovação do Planejamento e Orçamento. Natureza da Informação Controle: Classes 7 - Controles Devedores; e 8 - Controles",
  "condicao": "Credores. Caso o somatório do valor a Débito (tipo de lançamento devedor) seja diferente do somatório do valor a Crédito (tipo de lançamento credor), para o mesmo mês, mesma Natureza da Informação, e mesmo Tipo de Movimento Contábil.",
  "severidade": "impeditiva",
  "pagina": 547
 },
 {
  "codigo": "CON200",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência entre a Conta Disponibilidade por Destinação de Recursos Disponível e o resultado da confrontação entre as Contas Financeiras do Ativo e as Contas Financeiras do Passivo, menos as contas de Empenhos e Restos a Pagar não Processados a Liquidar Verificação executada para cada Fonte de Recursos.",
  "condicao": "Valor 1: Obter movimento contas Classe 8: conta 8.2.1.1.1.01.00 ( + ) 8.2.1.1.1.02.00 (créditos menos débitos); Valor 2: Obter movimento contas Classe 1 - Ativo Financeiro (débitos menos créditos); Valor 3: Obter movimento contas Classe 2 - Passivo Financeiro (créditos menos débitos); Valor 4: Obter movimento contas Classe 6 - Crédito Empenhado a Liquidar: conta 6.2.2.1.3.01.00 (+) Restos a Pagar Não Processados a Liquidar: contas 6.3.1.1.0.00.00, 6.3.1.5.0.00.00, 6.3.1.6.0.00.00 e 6.3.1.7.1.00.00 (créditos menos débitos); Obs.: Tipo de movimento contábil 01 e 02. Caso o saldo da Conta DDR Disponível (Valor 1) seja diferente do resultado da confrontação entre o saldo das Contas Financeiras do Ativo (Valor 2) e o saldo das Contas Financeiras do Passivo (Valor 3), menos as contas de Empenhos e Restos a Pagar não Processados a Liquidar (Valor 4). Valor Final: Valor 1 - (Valor 2 - Valor 3 - Valor 4)<>0 (diferente de zero)",
  "severidade": "impeditiva",
  "pagina": 548
 },
 {
  "codigo": "CON201",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência entre as Contas de Disponibilidade por Destinação de Recursos Comprometida e as Contas Financeiras do Passivo, considerando as contas de Empenhos e Restos a Pagar não Processados a Liquidar Verificação executada para cada Fonte de Recursos.",
  "condicao": "Valor 1: Obter movimento contas Classe 8: conta 8.2.1.1.2.00.00 (+) 8.2.1.1.3.01.00 (+) 8.2.1.1.3.02.00 (+) 8.2.1.1.3.03.00 (créditos menos débitos); Valor 2: Obter movimento contas Classe 2 - Passivo Financeiro (créditos menos débitos); Valor 3: Obter movimento contas Classe 6 - Crédito Empenhado a Liquidar: conta 6.2.2.1.3.01.00 (+) Restos a Pagar Não Processados a Liquidar: contas 6.3.1.1.0.00.00, 6.3.1.5.0.00.00, 6.3.1.6.0.00.00 e 6.3.1.7.1.00.00 (créditos menos débitos); Obs.: Tipo de movimento contábil 01 e 02. Caso o saldo da Conta DDR Comprometida (Valor 1) seja diferente do saldo das Contas Financeiras do Passivo (Valor 2), somada às contas de Restos a Pagar não Processados a Liquidar (Valor 3).",
  "severidade": "impeditiva",
  "pagina": 548
 },
 {
  "codigo": "CON202",
  "modulo": "Registros Contábeis",
  "fase": "Valor Final: Valor 1 - (Valor 2 + Valor 3) <> 0 (diferente de zero) Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência entre as Contas de Disponibilidade por Destinação de Recursos e as Contas Financeiras do Ativo Verificação executada para cada Fonte de Recursos.",
  "condicao": "Valor 1: Obter movimento contas Classe 8: conta 8.2.1.1.1.01.00 (+) 8.2.1.1.1.02.00 (+) 8.2.1.1.2.00.00 (+) 8.2.1.1.3.01.00 (+) 8.2.1.1.3.02.00 (+) 8.2.1.1.3.03.00 (créditos menos débitos); Valor 2: Obter movimento contas Classe 1 - Ativo Financeiro (débitos menos créditos); Obs.: Tipo de movimento contábil 01 e 02. Caso o saldo das Contas de DDR Disponível somado ao saldo das Contas de DDR Comprometida (Valor 1) seja diferente do saldo das Contas Financeiras do Ativo (Valor 2).",
  "severidade": "impeditiva",
  "pagina": 549
 },
 {
  "codigo": "CON203",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência entre a Conta Controle da Disponibilidade de Recursos menos a Conta Disponibilidade por Destinação de Recursos Utilizada, com as Contas Financeiras do Ativo Verificação executada para cada Fonte de Recursos.",
  "condicao": "Valor 1: Obter movimento conta Classe 7: conta 7.2.1.1.0.00.00 (débitos menos créditos); Valor 2: Obter movimento conta Classe 8: conta 8.2.1.1.4.00.00 (créditos menos débitos); Valor 3: Obter movimento contas Classe 1 - Ativo Financeiro (débitos menos créditos); Obs.: Tipo de movimento contábil 01 e 02. Caso o saldo da Conta Controle da Disponibilidade de Recursos (Valor 1) menos o saldo da Conta DDR Utilizada (Valor 2) seja diferente do saldo das Contas Financeiras do Ativo (Valor 3).",
  "severidade": "impeditiva",
  "pagina": 549
 },
 {
  "codigo": "CON204",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Disponibilidade por Destinação de Recursos Utilizada no encerramento do exercício Verificação executada para cada Fonte de Recursos.",
  "condicao": "Valor 1: Obter movimento contas Classe 8: conta 8.2.1.1.4.00.00 (créditos menos débitos); Caso o saldo da conta DDR Utilizada (Valor 1) seja diferente de zero, no mês de dezembro.",
  "severidade": "impeditiva",
  "pagina": 549
 },
 {
  "codigo": "CON205",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas",
  "descricao": "Verifica a consistência entre os lançamentos de abertura de exercício e os saldos finais do exercício anterior Verificação 1: a soma do total dos débitos menos os créditos, em cada conta analítica da classe 1 - Ativo, com atributo “F”, movimento tipo 1, em janeiro do exercício atual, deve ser igual à soma de todos os débitos menos os créditos com atributo “F”, no exercício anterior.",
  "condicao": "e Associações Verificação 2: a soma do total dos débitos menos os créditos, em cada conta analítica da classe 1 - Ativo, com atributo “P”, movimento tipo 1, em janeiro do exercício atual, deve ser igual à soma de todos os débitos menos os créditos com atributo “P”, no exercício anterior. Verificação 3: a soma do total dos créditos menos os débitos, em cada conta analítica da classe 2 - Passivo e Patrimônio Líquido, com atributo “F”, movimento tipo 1 , deve ser igual à soma de todos os créditos menos os débitos com atributo “F”, no exercício anterior. Verificação 4: a soma do total dos créditos menos os débitos, em cada conta analítica da classe 2 - Passivo e Patrimônio Líquido, com atributo “P”, movimento tipo 1 , deve ser igual à soma de todos os créditos menos os débitos com atributo “P”, no exercício anterior. Verificação 5: não pode haver lançamento com o tipo de movimento tipo 1 - abertura do exercício, nas classes 3 - Variação Patrimonial Diminutiva e 4 - Variação Patrimonial Aumentativa. Verificação 6: a soma do total dos débitos menos os créditos, em cada conta analítica das classes 5 - Controles da Aprovação do Planejamento e Orçamento e 7- Controles Devedores, movimento tipo 1, em janeiro do exercício atual, deve ser igual à soma de todos os débitos menos os créditos no exercício anterior. Verificação 7: a soma do total dos créditos menos os débitos, em cada conta analítica das classes 6 - Controles da Execução do Planejamento e Orçamento e 8- Controles Credores, movimento tipo 1, em janeiro do exercício atual, deve ser igual à soma de todos os créditos menos os débitos no exercício anterior. Condição: Caso o saldo contábil ou corrente das contas elencadas abaixo seja diferente de zero, no mês de dezembro. Obs.: verificação de forma agrupada para as seguintes contas (do exercício e exercícios anteriores - eventos 1.2, 1.3, 1.4, 1.5, 1.6, 1.7 e 1.8): 2.1.1.1.1.01.XX e 2.1.1.1.1.02.XX 2.1.1.1.1.03.01 e 2.1.1.1.1.03.04 2.1.1.2.1.01.00 e 2.1.1.2.1.02.00 2.1.1.2.1.03.01 e 2.1.1.2.1.03.04 2.1.1.3.1.01.00 e 2.1.1.3.1.02.00 2.1.3.1.X.02.01 e 2.1.3.1.X.02.04 2.1.3.1.X.04.01 e 2.1.3.1.X.04.04 2.1.8.9.1.01.02 e 2.1.8.9.1.01.03 2.1.8.9.1.05.01 e 2.1.8.9.1.05.02 2.2.2.5.X.01.01 e 2.2.2.5.X.01.02 2.2.2.5.X.02.01 e 2.2.2.5.X.02.02 2.2.2.5.X.03.01 e 2.2.2.5.X.03.02 2.2.2.5.X.04.01 e 2.2.2.5.X.04.02 2.2.2.6.1.01.01 e 2.2.2.6.1.01.02 2.2.2.6.1.02.01 e 2.2.2.6.1.02.02 2.2.2.6.1.03.01 e 2.2.2.6.1.03.02 2.2.2.6.1.04.01 e 2.2.2.6.1.04.02 2.3.7.1.X.01.00, 2.3.7.1.X.02.00 e 2.3.7.1.X.03.00 2.3.7.2.X.01.00 e 2.3.7.2.X.02.00 2.3.7.2.X.04.00 e 2.3.7.2.X.05.00 5.3.2.1.0.00.00 e 5.3.2.7.0.00.00 6.3.2.7.0.00.00 e 6.3.2.1.0.00.00 5.3.1.1.0.00.00 e 5.3.1.7.0.00.00 6.3.1.7.2.00.00 e 6.3.1.2.0.00.00 6.3.1.7.1.00.00 e 6.3.1.1.0.00.00 8.2.1.1.1.01.00 e 8.2.1.1.1.02.00 8.5.3.3.1.00.00 e 8.5.3.3.7.00.00 8.5.3.4.1.00.00 e 8.5.3.4.4.00.00 Condição: Caso a diferença entre débitos e créditos dos lançamentos do tipo de movimento contábil 1 (Abertura do Exercício) de janeiro do exercício atual seja diferente do saldo final do exercício anterior. A validação também ocorre para cada um dos detalhamento de saldos de conta corrente das contas contábeis que possuam tal informação.",
  "severidade": "impeditiva",
  "pagina": 549
 },
 {
  "codigo": "CON208",
  "modulo": "Registros Contábeis",
  "fase": "Registros",
  "descricao": "Verifica a existência de",
  "condicao": "Caso a conta contábil possua natureza do saldo igual a Devedor, mas o saldo da conta Contábeis Municipais, exceto Empresas e Associações conta com natureza devedora apresentando saldo credor seja Credor.",
  "severidade": "impeditiva",
  "pagina": 550
 },
 {
  "codigo": "CON209",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a existência de conta com natureza credora apresentando saldo devedor",
  "condicao": "Caso a conta contábil possua natureza do saldo igual a Credor, mas o saldo da conta seja devedor.",
  "severidade": "impeditiva",
  "pagina": 552
 },
 {
  "codigo": "CON210",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a dedução de 20% para a formação do FUNDEB na arrecadação da receita de FPM",
  "condicao": "Valor 1: Obter movimento conta 6.2.1.2.0.00.00 Receita Realizada, combinado com a Tabela Conta Corrente 1, Receita 1.7.1.1.51.1.X (créditos menos débitos). Valor 2: Obter movimento conta 6.2.1.3.1.01.00 (-) FUNDEB, combinado com a Tabela Conta Corrente 1, Receita 1.7.1.1.51.1.X (débitos menos créditos). Valor 3: Obter movimento conta 6.2.1.3.9.00.00 (-) OUTRAS DEDUÇÕES DA RECEITA REALIZADA, combinado com a Tabela Conta Corrente 1, Receita 1.7.1.1.51.1.X, (débitos menos créditos). Valor 4: Valor 1 ( - ) Valor 3. Condição: Caso o Valor 2 não represente 20% do Valor 4.",
  "severidade": "impeditiva",
  "pagina": 552
 },
 {
  "codigo": "CON211",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a dedução de 20% para a formação do FUNDEB na arrecadação da receita de ITR",
  "condicao": "Valor 1: Obter movimento conta 6.2.1.2.0.00.00 - Receita Realizada, combinado com a Tabela Conta Corrente 1, Receita 1.7.1.1.52.0.X (créditos menos débitos). Valor 2: Obter movimento conta 6.2.1.3.1.01.00 - (-) FUNDEB, combinado com a Tabela Conta Corrente 1, Receita 1.7.1.1.52.0.X (débitos menos créditos). Condição: Caso o Valor 2 não represente 20% do Valor 1.",
  "severidade": "impeditiva",
  "pagina": 552
 },
 {
  "codigo": "CON213",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a dedução de 20% para a formação do FUNDEB na arrecadação da receita de ICMS",
  "condicao": "Valor 1: Obter movimento conta 6.2.1.2.0.00.00 - Receita Realizada, combinado com a Tabela Conta Corrente 1, Receita 1.7.2.1.50.0.X (créditos menos débitos). Valor 2: Obter movimento conta 6.2.1.3.1.01.00 - (-) FUNDEB, combinado com a Tabela Conta Corrente 1, Receita 1.7.2.1.50.0.X (débitos menos créditos). Condição: Caso o Valor 2 não represente 20% do Valor 1.",
  "severidade": "impeditiva",
  "pagina": 552
 },
 {
  "codigo": "CON214",
  "modulo": "Registros Contábeis",
  "fase": "Registros",
  "descricao": "Verifica a dedução de 20%",
  "condicao": "Valor 1: Obter movimento conta 6.2.1.2.0.00.00 - Receita Realizada, combinado com a Contábeis Municipais, exceto Empresas e Associações para a formação do FUNDEB na arrecadação da receita de IPVA Tabela Conta Corrente 1, Receita 1.7.2.1.51.0.X (créditos menos débitos). Valor 2: Obter movimento conta 6.2.1.3.1.01.00 - (-) FUNDEB, combinado com a Tabela Conta Corrente 1, Receita 1.7.2.1.51.0.X (débitos menos créditos). Condição: Caso o Valor 2 não represente 20% do Valor 1.",
  "severidade": "impeditiva",
  "pagina": 552
 },
 {
  "codigo": "CON215",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a dedução de 20% para a formação do FUNDEB na arrecadação da receita de IPI Exportação",
  "condicao": "Valor 1: Obter movimento conta 6.2.1.2.0.00.00 - Receita Realizada, combinado com a Tabela Conta Corrente 1, Receita 1.7.2.1.52.0.X (créditos menos débitos). Valor 2: Obter movimento conta 6.2.1.3.1.01.00 - (-) FUNDEB, combinado com a Tabela Conta Corrente 1, Receita 1.7.2.1.52.0.X (débitos menos créditos). Condição: Caso o Valor 2 não represente 20% do Valor 1.",
  "severidade": "impeditiva",
  "pagina": 553
 },
 {
  "codigo": "CON216",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 1 - Célula da Receita Validação 1:",
  "condicao": "Caso o detalhamento da Conta Corrente 1 contenha informações que não estejam referenciadas nas respectivas tabelas de cadastro. As informações validadas são: Tipo de Dedução, Natureza da Receita, Grupo de Destinação de Recursos, Fonte de Recursos e Código de Acompanhamento da Execução Orçamentária. Validação 2: Caso a combinação da Natureza da Receita com a Fonte de Recursos não exista no arquivo Compatibilidade Natureza Receita x Fonte Recursos, disponível na Documentação Contábil 2025. Tal validação é aplicável apenas para as contas contábeis que representam a receita realizada e as suas deduções, quais sejam, contas 6.2.1.2.X e 6.2.1.3.X.",
  "severidade": "impeditiva",
  "pagina": 553
 },
 {
  "codigo": "CON217",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 2 - Destinação de Recursos",
  "condicao": "Caso o detalhamento da Conta Corrente 2 contenha informações que não estejam referenciadas nas respectivas tabelas de cadastro. As informações validadas são: Grupo de Destinação de Recursos, Fonte de Recursos e Código de Acompanhamento da Execução Orçamentária.",
  "severidade": "impeditiva",
  "pagina": 553
 },
 {
  "codigo": "CON218",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 3 - Célula da Despesa Validação 1:",
  "condicao": "Caso o detalhamento da Conta Corrente 3 contenha informações que não estejam referenciadas nas respectivas tabelas de cadastro. As informações validadas são: Grupo de Destinação de Recursos, Fonte de Recursos, e Código de Acompanhamento da Execução Orçamentária. Validação 2: Caso o conjunto das seguintes informações não represente uma Dotações da LOA, incluindo Créditos Adicionais: Unidade Orçamentária, Tipo de Dotação, Projeto/Atividade, Natureza da Despesa, Grupo de Destinação de Recursos, Fonte de Recursos e Código de Acompanhamento da Execução Orçamentária.",
  "severidade": "impeditiva",
  "pagina": 553
 },
 {
  "codigo": "CON219",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 4 - Fonte de Recurso para Abertura de Créditos",
  "condicao": "Caso o detalhamento da Conta Corrente 4 contenha informações que não estejam referenciadas nas respectivas tabelas de cadastro. As informações validadas são: Tabela 20 – Tipo de Fonte de Recursos para Crédito Adicional, e Fonte de Recursos.",
  "severidade": "impeditiva",
  "pagina": 554
 },
 {
  "codigo": "CON220",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 5 - Conta Bancária + FR Validação 1:",
  "condicao": "Caso o detalhamento da Conta Corrente 5 contenha informações que não estejam referenciadas nas respectivas tabelas de cadastro. As informações validadas são: Grupo de Destinação de Recursos, Fonte de Recursos e Código de Acompanhamento da Execução Orçamentária. Validação 2: Caso o conjunto das seguintes informações não represente uma Conta Bancária Ativa até o mês: Banco, Agência, Dígito Verificador da Agência, Conta Bancária, e Dígito Verificador da Conta Bancária.",
  "severidade": "impeditiva",
  "pagina": 554
 },
 {
  "codigo": "CON221",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 6 - Credor",
  "condicao": "Caso o detalhamento da Conta Corrente 6 contenha CPF ou CNPJ inválidos.",
  "severidade": "impeditiva",
  "pagina": 554
 },
 {
  "codigo": "CON222",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 7 - Empenho Validação 1:",
  "condicao": "Caso o detalhamento da Conta Corrente 7 contenha informações que não estejam referenciadas nas respectivas tabelas de cadastro. As informações validadas são: Grupo de Destinação de Recursos, Fonte de Recursos e Código de Acompanhamento da Execução Orçamentária. Validação 2: Caso o empenho e subempenho (quando existente) informados não representem os dados enviados pelo módulo Execução Orçamentária. Validação 3: Para as contas contábeis da classe orçamentária, a “FR+CO” informada na conta corrente 7 deve ser igual à “FR+CO” informada no empenho. Validação 4: Para as contas contábeis das classes patrimonial e de controle, a “FR+CO” informada na conta corrente 7 deve ser igual à “FR+CO” apenas se o CO for igual a 3101, 3110, 3111, 3120, 3121, 3130, 3140, 3201, 3202, 3210, 3211, 3220, 3221, 7001, 7002, 7003, 7004, 7005 e 7006. Validação 5: Para os empenhos relacionados aos restos a pagar, cuja emissão ocorreu antes de 2023, as validações 3 e 4 são aplicáveis observando-se a tabela de equivalência “De - Para” das fontes de recursos existentes até 2022 com a nova tabela de fontes de recursos válida a partir de 2023. Obs.: As validações acima refletem as orientações contidas no documento “Destinação da Receita Pública”, publicado em 2022, com aplicação para 2023, e que permanecem válidos até o exercício atual, já que a informação do “CO” para todas as contas contábeis é obrigatória apenas para alguns marcadores. O marcador 1002, por exemplo, é obrigatório apenas para a execução orçamentária da despesa, motivo pelo qual não é efetuada a validação desse “CO” do empenho com o “CO” informado nas contas das classes patrimonial e de controle. Já o marcador 3110 é obrigatório na execução orçamentária da despesa e da receita, motivo pelo qual o “CO” do empenho deve ser igual ao “CO” informado em todas as contas contábeis vinculadas à conta corrente 7.",
  "severidade": "impeditiva",
  "pagina": 554
 },
 {
  "codigo": "CON223",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 8 - Dedução da Receita/Destinação de Recursos",
  "condicao": "Caso o detalhamento da Conta Corrente 8 contenha informações que não estejam referenciadas nas respectivas tabelas de cadastro. As informações validadas são: Tipo de Dedução, Grupo de Destinação de Recursos, Fonte de Recursos e Código de Acompanhamento da Execução Orçamentária.",
  "severidade": "impeditiva",
  "pagina": 555
 },
 {
  "codigo": "CON224",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 9 - Especificação da Unidade Gestora",
  "condicao": "Caso o detalhamento da Conta Corrente 9 contenha informações que não estejam referenciadas nas respectivas tabelas de cadastro. As informações validadas são: Tabela 55 – Tipo de Especificação da Unidade Gestora, Grupo de Destinação de Recursos, Fonte de Recursos e Código de Acompanhamento da Execução Orçamentária.",
  "severidade": "impeditiva",
  "pagina": 555
 },
 {
  "codigo": "CON225",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 10 - Precatório Validação 1:",
  "condicao": "Caso o detalhamento da Conta Corrente 10 contenha informações que não estejam referenciadas nas respectivas tabelas de cadastro. As informações validadas são: Tabela 64 – Origem do Precatório, e Tabela 65 – Natureza do Precatório. Validação 2: Caso o detalhamento da Conta Corrente 10 contenha CPF ou CNPJ inválidos.",
  "severidade": "impeditiva",
  "pagina": 555
 },
 {
  "codigo": "CON226",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 11 - Dívida Fundada Validação 1:",
  "condicao": "Caso o detalhamento da Conta Corrente 11 contenha informações que não estejam referenciadas nas respectivas tabelas de cadastro. As informações validadas são: Tabela 85 – Tipo de Instituição Credora da Dívida. Validação 2: Caso o conjunto das seguintes informações não represente um Contrato da Dívida Pública: Ano da Lei Autorizativa, Número da Lei Autorizativa, Ano do Contrato, e Número do Contrato.",
  "severidade": "impeditiva",
  "pagina": 556
 },
 {
  "codigo": "CON227",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 12 - Responsáveis",
  "condicao": "Caso o detalhamento da Conta Corrente 12 contenha CPF ou CNPJ inválidos.",
  "severidade": "impeditiva",
  "pagina": 556
 },
 {
  "codigo": "CON228",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 13 - Consórcios Validação 1:",
  "condicao": "Caso o detalhamento da Conta Corrente 13 contenha informações que não estejam referenciadas nas respectivas tabelas de cadastro. As informações validadas são: Função, Subfunção, Natureza da Despesa, Grupo de Destinação de Recursos, Fonte de Recursos e Código de Acompanhamento da Execução Orçamentária. Validação 2: Caso o CNPJ informado não represente um Consórcio Público ativo cadastrado junto ao TCE.",
  "severidade": "impeditiva",
  "pagina": 556
 },
 {
  "codigo": "CON229",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 14 - Contratos e Convênios Validação 1:",
  "condicao": "Caso o conjunto das seguintes informações não represente um Contrato, enviado previamente pelo módulo Atos Jurídicos: Ano do Contrato, Número do Contrato, CPF ou CNPJ do Contratado. Validação 2: Caso o conjunto das seguintes informações não represente um Convênio, enviado previamente pelo módulo Atos Jurídicos: Ano do Convênio, Número do Convênio, CPF ou CNPJ do Participante do Convênio. Obs.: As seguintes contas contábeis não são validadas: 1.1.2.3.1.02.00, 7.1.1.3.1.08.00, 7.1.2.3.1.09.00, 7.5.1.0.0.00.00, 7.5.2.0.0.00.00, 7.5.3.5.0.00.00, 7.5.3.6.0.00.00, 7.5.3.7.0.00.00, 8.1.1.3.1.08.01, 8.1.1.3.1.08.02, 8.1.1.3.1.08.03, 8.1.2.3.1.09.01, 8.1.2.3.1.09.02, 8.1.2.3.1.09.03, 8.5.1.1.0.00.00, 8.5.1.2.0.00.00, 8.5.2.1.0.00.00, 8.5.2.2.0.00.00, 8.5.2.3.0.00.00, 8.5.2.4.0.00.00, 8.5.2.5.0.00.00, 8.5.2.6.0.00.00, 8.5.3.5.0.00.00, 8.5.3.6.0.00.00, 8.5.3.7.0.00.00.",
  "severidade": "nao_impeditiva",
  "pagina": 556
 },
 {
  "codigo": "CON230",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 15 - Dívida Mobiliária",
  "condicao": "Caso a formatação enviada esteja incorreta (tamanho e posição dos campos).",
  "severidade": "impeditiva",
  "pagina": 557
 },
 {
  "codigo": "CON231",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 16 - Ano + Credor + Nome do Credor",
  "condicao": "Caso o detalhamento da Conta Corrente 16 contenha CPF ou CNPJ inválidos.",
  "severidade": "impeditiva",
  "pagina": 557
 },
 {
  "codigo": "CON232",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 17- Projeto/Atividade Validação 1:",
  "condicao": "Caso o detalhamento da Conta Corrente 17 contenha informações que não estejam referenciadas nas respectivas tabelas de cadastro. As informações validadas são: Tabela 06 – Tipo de Ação. Validação 2: Caso o projeto/atividade informado não represente um Ação de Governo do PPA. Tal validação ocorre para as contas contábeis 5.1.1 e 6.1.1. Validação 3: Caso o projeto/atividade informado não represente um Projeto/Atividade da LOA. Tal validação ocorre para as contas contábeis 5.1.2.X, 5.2.2.X, 6.1.2.X e 6.2.2.X.",
  "severidade": "impeditiva",
  "pagina": 557
 },
 {
  "codigo": "CON233",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 18 - Credor + Destinação de Recursos Validação 1:",
  "condicao": "Caso o detalhamento da Conta Corrente 18 contenha informações que não estejam referenciadas nas respectivas tabelas de cadastro. As informações validadas são: Grupo de Destinação de Recursos, Fonte de Recursos e Código de Acompanhamento da Execução Orçamentária. Validação 2: Caso o detalhamento da Conta Corrente 18 contenha CPF ou CNPJ inválidos.",
  "severidade": "impeditiva",
  "pagina": 557
 },
 {
  "codigo": "CON234",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas",
  "descricao": "Verifica a existência de saldo credor nos detalhamentos das contas correntes 2 - Destinação de Recursos e 5 - Conta Bancária + FR",
  "condicao": "Caso a conta contábil possua natureza do saldo igual a Credor, mas o saldo da conta corrente seja Devedor. Obs.: Validação executada apenas para as contas contábeis vinculadas às contas correntes 2 - Destinação de Recursos ou 5 - Conta Bancária + FR.",
  "severidade": "nao_impeditiva",
  "pagina": 557
 },
 {
  "codigo": "CON235",
  "modulo": "Registros Contábeis",
  "fase": "e Associações Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a existência de saldo contábil ou corrente em contas que devem ser encerradas ao final do exercício",
  "condicao": "Caso o saldo contábil ou corrente das contas elencadas abaixo seja diferente de zero, no mês de dezembro. Contas contábeis que precisam ser encerradas ao final do exercício: 3.X.X.X.X.XX.XX, 4.X.X.X.X.XX.XX, 5.2.X.X.X.XX.XX, 6.2.X.X.X.XX.XX, 5.3.1.1.0.00.00, 5.3.2.1.0.00.00, 6.3.1.3.0.00.00, 6.3.1.4.0.00.00, 6.3.1.9.0.00.00, 6.3.2.2.0.00.00, 6.3.2.9.0.00.00, 8.1.1.1.1.01.02, 8.1.1.1.1.01.04, 8.1.1.1.1.01.06, 8.1.1.1.1.01.08, 8.1.1.1.1.01.10, 8.1.1.1.1.01.12, 8.1.1.1.1.01.14, 8.1.1.1.1.01.16, 8.1.1.1.1.01.99, 8.1.1.1.1.02.02, 8.1.1.1.1.02.04, 8.1.1.1.1.02.06, 8.1.1.1.1.02.08, 8.1.1.1.1.02.10, 8.1.1.1.1.02.12, 8.1.1.1.1.02.14, 8.1.1.1.1.02.16, 8.1.1.1.1.02.99, 8.1.1.1.1.03.02, 8.1.1.1.1.03.04, 8.1.1.1.1.03.06, 8.1.1.1.1.03.99, 8.1.1.1.1.04.02, 8.1.1.1.1.04.04, 8.1.1.1.1.04.06, 8.1.1.2.1.01.04, 8.1.1.2.1.01.05, 8.1.1.2.1.01.08, 8.1.1.2.1.01.09, 8.1.1.2.1.01.10, 8.1.1.2.1.01.11, 8.1.1.2.1.01.12, 8.1.1.2.1.02.04, 8.1.1.2.1.02.05, 8.1.1.2.1.02.08, 8.1.1.2.1.02.09, 8.1.1.2.1.02.10, 8.1.1.2.1.99.04, 8.1.1.2.1.99.05, 8.1.1.2.1.99.08, 8.1.1.2.1.99.09, 8.1.1.2.1.99.10, 8.1.1.3.1.01.02, 8.1.1.3.1.02.02, 8.1.1.3.1.03.02, 8.1.1.3.1.04.02, 8.1.1.3.1.05.02, 8.1.1.3.1.99.02, 8.1.1.9.1.02.00, 8.1.2.1.1.01.03, 8.1.2.1.1.01.06, 8.1.2.1.1.01.09, 8.1.2.1.1.01.12, 8.1.2.1.1.01.15, 8.1.2.1.1.01.18, 8.1.2.1.1.01.21, 8.1.2.1.1.02.03, 8.1.2.1.1.02.06, 8.1.2.1.1.02.09, 8.1.2.1.1.02.12, 8.1.2.1.1.02.15, 8.1.2.1.1.02.18, 8.1.2.1.1.02.21, 8.1.2.1.1.03.03, 8.1.2.1.1.03.06, 8.1.2.1.1.03.09, 8.1.2.1.1.03.12, 8.1.2.1.1.04.03, 8.1.2.1.1.04.06, 8.1.2.1.1.04.09, 8.1.2.1.1.04.12, 8.1.2.2.1.01.04, 8.1.2.2.1.01.05, 8.1.2.2.1.01.08, 8.1.2.2.1.01.09, 8.1.2.2.1.01.10, 8.1.2.2.1.01.11, 8.1.2.2.1.01.12, 8.1.2.2.1.02.04, 8.1.2.2.1.02.05, 8.1.2.2.1.02.08, 8.1.2.2.1.02.09, 8.1.2.2.1.02.10, 8.1.2.2.1.99.04, 8.1.2.2.1.99.05, 8.1.2.2.1.99.08, 8.1.2.2.1.99.09, 8.1.2.2.1.99.10, 8.1.2.3.1.01.02, 8.1.2.3.1.02.02, 8.1.2.3.1.03.02, 8.1.2.3.1.04.02, 8.1.2.3.1.05.02, 8.1.2.3.1.06.02, 8.1.2.3.1.07.02, 8.1.2.3.1.08.02, 8.1.2.3.1.08.04, 8.1.2.3.1.08.06, 8.1.2.3.1.99.02, 8.1.2.9.1.02.00, 8.2.1.1.4.00.00, 8.3.2.2.0.00.00, 8.3.2.4.0.00.00, 8.3.2.5.0.00.00, 8.5.1.2.0.00.00, 8.5.2.4.0.00.00, 8.5.3.1.0.00.00, 8.5.3.2.1.00.00, 8.5.3.2.2.00.00, 8.5.3.2.3.00.00, 8.5.3.2.4.00.00, 8.5.3.2.5.00.00, 8.5.3.2.6.00.00, 8.5.3.2.7.00.00, 8.5.3.3.3.00.00, 8.5.3.3.4.00.00, 8.5.3.3.8.00.00, 8.5.3.4.2.00.00, 8.5.3.4.5.00.00, 8.5.3.5.0.00.00, 8.9.1.2.1.03.00, 8.9.1.2.1.06.00, 8.9.3.2.0.00.00.",
  "severidade": "impeditiva",
  "pagina": 558
 },
 {
  "codigo": "CON236",
  "modulo": "Registros Contábeis",
  "fase": "Registros",
  "descricao": "Verifica a consistência do Verificação 1: a soma dos débitos menos os créditos da contas 4.X.X.X.1.XX.XX, menos",
  "condicao": "Contábeis Municipais, exceto Empresas e Associações encerramento das contas de VPA e VPD, por nível de consolidação a soma dos créditos menos os débitos das contas 3.X.X.X.1.XX.XX deve ser igual à soma dos créditos menos os débitos da conta 2.3.7.1.1.01.00 - CONSOLIDAÇÃO para o tipo de movimento 03 - encerramento do exercício. Verificação 2: a soma dos débitos menos os créditos da contas 4.X.X.X.2.XX.XX, menos a soma dos créditos menos os débitos das contas 3.X.X.X.2.XX.XX deve ser igual à soma dos créditos menos os débitos da conta 2.3.7.1.2.01.00 - INTRA OFSS para o tipo de movimento 03 - encerramento do exercício. Verificação 3: a soma dos débitos menos os créditos da contas 4.X.X.X.3.XX.XX, menos a soma dos créditos menos os débitos das contas 3.X.X.X.3.XX.XX deve ser igual à soma dos créditos menos os débitos da conta 2.3.7.1.3.01.00 - INTER UNIÃO para o tipo de movimento 03 - encerramento do exercício. Verificação 4: a soma dos débitos menos os créditos da contas 4.X.X.X.4.XX.XX, menos a soma dos créditos menos os débitos das contas 3.X.X.X.4.XX.XX deve ser igual à soma dos créditos menos os débitos da conta 2.3.7.1.4.01.00 - INTER ESTADO para o tipo de movimento 03 - encerramento do exercício. Verificação 5: a soma dos débitos menos os créditos da contas 4.X.X.X.5.XX.XX, menos a soma dos créditos menos os débitos das contas 3.X.X.X.5.XX.XX deve ser igual à soma dos créditos menos os débitos da conta 2.3.7.1.5.01.00 - INTER MUNICÍPIO para o tipo de movimento 03 - encerramento do exercício. Condição: caso o somatório dos débitos menos os créditos, tipo de movimento 03 - encerramento do exercício, das contas de Variações Patrimoniais Aumentativas e Diminutivas seja diferente do somatório dos créditos menos os débitos na conta Superávits ou Déficits do Exercício, por nível de consolidação, no mês de dezembro.",
  "severidade": "impeditiva",
  "pagina": 558
 },
 {
  "codigo": "CON237",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência dos empenhos inscritos em restos a pagar Validação 1:",
  "condicao": "Caso o saldo devedor da conta 5.3.2.7.0.00.00 (movimento tipo 03 - Encerramento do Exercício) seja diferente do saldo da conta 6.2.2.1.3.03.00 (movimento tipo 02 - Movimento Mensal). Validação 2: Caso o saldo devedor da conta 5.3.1.7.0.00.00 (movimento tipo 03 - Encerramento do Exercício) seja diferente do saldo das contas 6.2.2.1.3.01.00 + 6.2.2.1.3.02.00 (movimento tipo 02 - Movimento Mensal).",
  "severidade": "impeditiva",
  "pagina": 559
 },
 {
  "codigo": "CON238",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais,",
  "descricao": "Verifica a consistência dos cancelamentos de restos a pagar",
  "condicao": "Caso o valor relativo ao cancelamento de restos a pagar de cada empenho (contas 6.3.1.9.X.XX.XX e 6.3.2.9.X.XX.XX, créditos menos débitos, conta corrente 7 - Empenho, tipo de movimento 2 - mensal) seja maior que o valor do empenho a pagar exceto Empresas e Associações inscrito em restos (contas 6.3.1.1.0.00.00, 6.3.1.2.0.00.00, 6.3.1.3.0.00.00 e 6.3.2.1.0.00.00, créditos menos débitos, conta corrente 7 - Empenho, tipo de movimento 01 - abertura do exercício).",
  "severidade": "impeditiva",
  "pagina": 559
 },
 {
  "codigo": "CON239",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência das liquidações de empenhos",
  "condicao": "Caso o somatório das liquidações de cada empenho, inclusive os inscritos em restos a pagar (contas 6.2.2.1.3.03.00, 6.3.1.3.0.00.00, créditos menos débitos, conta corrente 7 - Empenho, tipo de movimento 02 - mensal) seja maior do que o valor do respectivo empenho, considerando as anulações (contas 6.2.2.1.3.01.00, 6.2.2.1.3.02.00, 6.3.1.1.0.00.00 e 6.3.1.2.0.00.00, créditos sem indicativo de estorno menos débitos com indicativo de estorno, conta corrente 7 - Empenho, tipo de movimento 01 - abertura do exercício e 02 - mensal).",
  "severidade": "impeditiva",
  "pagina": 560
 },
 {
  "codigo": "CON240",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência dos pagamentos orçamentários",
  "condicao": "Caso o somatório dos pagamentos de cada empenho, inclusive os inscritos em restos a pagar (contas 6.2.2.1.3.04.00, 6.3.1.4.0.00.00 e 6.3.2.2.0.00.00, créditos menos débitos, conta corrente 7 - Empenho, tipo de movimento 02 - mensal) seja maior do que o somatório das liquidações do respectivo empenho, considerando as anulações (contas 6.2.2.1.3.03.00, 6.3.1.3.0.00.00 e 6.3.2.1.0.00.00, créditos sem indicativo de estorno menos débitos com indicativo de estorno, conta corrente 7 - Empenho, tipo de movimento 01 - abertura do exercício e 02 - mensal).",
  "severidade": "impeditiva",
  "pagina": 560
 },
 {
  "codigo": "CON291",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 19 - Despesas Executadas sem Prévio Empenho Validação 1:",
  "condicao": "Caso o detalhamento da Conta Corrente 19 contenha informações que não estejam referenciadas nas respectivas tabelas de cadastro. As informações validadas são: Função, Subfunção, Natureza da Despesa, Grupo de Destinação de Recursos, Fonte de Recursos e Código de Acompanhamento da Execução Orçamentária. Validação 2: Caso o detalhamento da Conta Corrente 19 contenha CPF ou CNPJ inválidos. Validação 3: Caso o detalhamento da Conta Corrente 19 contenha um mês inválido.",
  "severidade": "impeditiva",
  "pagina": 560
 },
 {
  "codigo": "CON292",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da Conta Corrente 20 - Receitas a Receber Validação 1:",
  "condicao": "Caso o detalhamento da Conta Corrente 20 contenha informações que não estejam referenciadas nas respectivas tabelas de cadastro. As informações validadas são: Natureza da Receita. Validação 2: Caso o detalhamento da Conta Corrente 20 contenha uma Natureza da Receita sintética.",
  "severidade": "impeditiva",
  "pagina": 560
 },
 {
  "codigo": "CON301",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da movimentação do Balanço Financeiro Aplicar para a esfera estadual e municipal (exceto empresas) 1) Obter o montante da Receita Orçamentária: contas 6.2.1.2 e 6.2.1.3, tipo de movimento 02, créditos menos débitos. 2) Obter o montante das Transferências Financeiras Recebidas: contas 4.5.1.1, 4.5.1.2.2.01 e 4.5.1.3 (exceto 4.5.1.3.2.02.02, 4.5.1.3.2.02.03, 4.5.1.3.2.02.04, 4.5.1.3.2.02.05 e 4.5.1.3.2.02.06), tipo de movimento 02, créditos menos débitos. 3) Obter o montante dos Recebimentos Extraorçamentários: contas 5.3.1.7 e 5.3.2.7, tipo de movimento 03, débitos menos créditos; contas 2.1.2.1.1.02.05, 2.1.8.1.1, 2.1.8.8, 2.1.8.9.1.97 e 2.1.8.9.2.01.07, tipo de movimento 02, créditos; conta 4.6.4.1.X.02, tipo de movimento 02, créditos menos débitos. 4) Obter o Saldo do Exercício Anterior: contas 1.1.1, 1.1.3 (exceto 1.1.3.5.1.08), 1.2.1.3 e 1.1.4, tipo de movimento 01, débitos menos créditos, atributo \"F\". 5) Obter o montante da Despesa Orçamentária: contas 6.2.2.1.3, tipo de movimento 02, créditos menos débitos. 6) Obter o montante das Transferências Financeiras Concedidas: contas 3.5.1.1, 3.5.1.2.2.01 e 3.5.1.3 (exceto 3.5.1.3.2.02.02), tipo de movimento 02, débitos menos créditos. 7) Obter o montante dos Pagamentos Extraorçamentários: contas 6.3.1.4 e 6.3.2.2, tipo de movimento 02, créditos menos débitos; contas 2.1.2.1.1.02.05, 2.1.8.1.1, 2.1.8.8, 2.1.8.9.1.97 e 2.1.8.9.2.01.07, tipo de movimento 02, débitos; contas 1.1.3.4.1.04, 3.6.5.1.X.03, 3.6.1.4.1.03, 3.4.5.1.1 e 3.4.5.2.1, tipo de movimento 02, débitos menos créditos. 8) Obter o Saldo para o Exercício Seguinte: contas 1.1.1, 1.1.3 (exceto 1.1.3.5.1.08), 1.2.1.3 e 1.1.4, débitos menos créditos, atributo \"F\". Cálculo: 1 + 2 + 3 + 4 - 5 - 6 - 7 - 8 <> 0 Regra a ser aplicada apenas no mês de dezembro.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 561
 },
 {
  "codigo": "CON302",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica os totalizadores informados de Registros Contábeis Apura a quantidade de registros cadastrados em tabelas envolvidas com o assunto “Registros Contábeis Municipais, exceto Empresas e Associações”.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 561
 },
 {
  "codigo": "CON303",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis de Empresas e Associações",
  "descricao": "Verifica totalizadores informados de Registros Contábeis Empresas e Associações Apura a quantidade de registros cadastrados em tabelas envolvidas com o assunto “Registros Contábeis de Empresas e Associações”.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 562
 },
 {
  "codigo": "CON600",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência do saldo final da conta de Disponibilidade por Destinação de Recursos Verificação executada para cada Fonte de Recursos. 1) Obter o saldo inicial da DDR: contas 8.2.1.1.1.01.00 e 8.2.1.1.1.02.00, créditos menos débitos, tipo de movimento 01 - abertura do exercício. 2) Obter o montante da Receita Arrecadada: contas 6.2.1.2.0.00.00 e 6.2.1.3.X.XX.XX, créditos menos débitos, tipo de movimento 02 - mensal. 3) Obter o montante das Transferências Financeiras Recebidas: contas 4.5.1.1.2.00.00, 4.5.1.2.2.01.XX e 4.5.1.3.2.XX.XX (exceto 4.5.1.3.2.02.02, 4.5.1.3.2.02.03, 4.5.1.3.2.02.04, 4.5.1.3.2.02.05 e 4.5.1.3.2.02.06), créditos menos débitos, tipo de movimento 02 - mensal. 4) Obter o montante dos cancelamentos de Passivos Financeiros: contas 6.3.1.9.X.XX.XX, 6.3.2.9.X.XX.XX e 4.6.4.1.X.02.00, créditos menos débitos, tipo de movimento 02 - mensal. 5) Obter o montante da Despesa Empenhada: contas 6.2.2.1.3.01.00, 6.2.2.1.3.02.00, 6.2.2.1.3.03.00 e 6.2.2.1.3.04.00, créditos menos débitos, tipo de movimento 02 - mensal. 6) Obter o Montante das Transferências Financeiras Concedidas: contas 3.5.1.1.2.00.00, 3.5.1.2.2.01.XX e 3.5.1.3.2.XX.XX (exceto conta 3.5.1.3.2.02.02), débitos menos créditos, tipo de movimento 02. 7) Obter o montante das perdas com aplicações financeiras superior à receita com ganhos no exercício: contas 3.6.1.4.1.03.00, 3.4.5.1.1.00.00 e 3.4.5.2.1.00.00 débitos menos créditos, tipo de movimento 02 - mensal. 8) Obter o montante das saídas irregulares de Caixa e Equivalente de Caixa: conta 1.1.3.4.1.04.00, débitos menos créditos, tipo de movimento 02 - mensal. 9) Obter o montante das Transferências de Créditos a Receber “F para “P”: conta 3.6.5.1.X.03.00, débitos menos créditos, tipo de movimento 02 - mensal. 10) Obter o saldo final das DDR: contas 8.2.1.1.1.01.00 e 8.2.1.1.1.02.00, créditos menos débitos. Condição:",
  "condicao": "Caso haja divergência no saldo final da DDR, considerando a movimentação no exercício.",
  "severidade": "impeditiva",
  "pagina": 562
 },
 {
  "codigo": "CON601",
  "modulo": "Registros Contábeis",
  "fase": "Cálculo: 1+2+3+4-5-6-7-8-9<>10 Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a existência de execução da despesa com recursos do exercício maior do que a receita arrecadada Verificação executada para cada Fonte de Recursos com Grupo de Destinação 1 - Recursos do Exercício Corrente (1.XXX). 1) Obter o montante da Receita Arrecadada: contas 6.2.1.2.0.00.00 e 6.2.1.3.X.XX.XX, créditos menos débitos, tipo de movimento 02 - mensal. 2) Obter o Montante das Transferências Financeiras Recebidas: contas 4.5.1.1.2.00.00, 4.5.1.2.2.01.XX e 4.5.1.3.2.XX.XX, créditos menos débitos, tipo de movimento 02 - mensal. 3) Obter o montante da Despesa Empenhada com recursos do exercício: contas 6.2.2.1.3.01.00, 6.2.2.1.3.02.00, 6.2.2.1.3.03.00 e 6.2.2.1.3.04.00, créditos menos débitos, tipo de movimento 02 - mensal, Grupo de Destinação 1. 4) Obter o montante da Despesa Liquidada com recursos do exercício: contas 6.2.2.1.3.03.00 e 6.2.2.1.3.04.00, créditos menos débitos, tipo de movimento 02 - mensal, Grupo de Destinação 1. Condição 1 (até o 5º bimestre): caso a despesa liquidada com recursos do exercício seja maior que a receita arrecadada. Cálculo: 4 > (1 + 2). Condição 2 (no 6º bimestre): caso a despesa empenhada com recursos do exercício seja maior que a receita arrecadada. Cálculo: 3 > (1 + 2).",
  "condicao": "",
  "severidade": "nao_impeditiva",
  "pagina": 563
 },
 {
  "codigo": "CON602",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência das operações intraorçamentárias das Unidades Gestoras pertencentes ao Orçamento Fiscal e da Seguridade Social do Município Verificação executada na Ratificação Geral, de forma Consolidada, ao final de cada mês. 1) Obter o montante do Ativo Intra OFSS: contas 1.X.X.X.2.XX.XX, débitos menos créditos, tipo de movimento 02 - mensal. 2) Obter o montante das Variações Patrimoniais Diminutivas Intra OFSS: contas 3.X.X.X.2.XX.XX, débitos menos créditos, tipo de movimento 02 - mensal. 3) Obter o montante do Passivo Intra OFSS: contas 2.X.X.X.2.XX.XX, créditos menos débitos, tipo de movimento 02 - mensal. 4) Obter o montante das Variações Patrimoniais Aumentativas Intra OFSS: contas 4.X.X.X.2.XX.XX, créditos menos débitos, tipo de movimento 02 - mensal. Condição:",
  "condicao": "Caso o somatório dos débitos em contas de Ativo e VPDs Intra OFSS de todas as Unidades Gestoras do município seja diferente do somatório dos créditos em contas de Passivo e VPAs Intra OFSS. Cálculo: (1+2) <> (3+4)",
  "severidade": "nao_impeditiva",
  "pagina": 563
 },
 {
  "codigo": "CON603",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência das operações intraorçamentárias das Unidades Gestoras pertencentes ao Orçamento Fiscal e da Seguridade Social do Município Verificação executada na Ratificação Geral, de forma Consolidada, ao final do exercício. 1) Obter o montante do Ativo Intra OFSS: contas 1.X.X.X.2.XX.XX, débitos menos créditos, tipo de movimento 02 - mensal. 2) Obter o montante das Variações Patrimoniais Diminutivas Intra OFSS: contas 3.X.X.X.2.XX.XX, débitos menos créditos, tipo de movimento 02 - mensal. 3) Obter o montante do Passivo Intra OFSS: contas 2.X.X.X.2.XX.XX, créditos menos débitos, tipo de movimento 02 - mensal. 4) Obter o montante das Variações Patrimoniais Aumentativas Intra OFSS: contas 4.X.X.X.2.XX.XX, créditos menos débitos, tipo de movimento 02 - mensal. Condição:",
  "condicao": "Caso o somatório dos débitos em contas de Ativo e VPDs Intra OFSS de todas as Unidades Gestoras do município seja diferente do somatório dos créditos em contas de Passivo e VPAs Intra OFSS. Cálculo: (1+2) <> (3+4)",
  "severidade": "impeditiva",
  "pagina": 564
 },
 {
  "codigo": "CON604",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência dos gastos com Inativos e Pensionistas",
  "condicao": "Caso haja registro na conta 6.2.2.1.3.01.00 - Crédito Empenhado a Liquidar, conta corrente 7 - Empenho, Elementos de Despesa “01 - Aposentadorias e Reformas”, “03 - Pensões” e “05 - Outros Benefícios Previdenciários”, em Grupo de Natureza de Despesa diferente de “1 - Pessoal e Encargos Sociais”.",
  "severidade": "impeditiva",
  "pagina": 564
 },
 {
  "codigo": "CON605",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência entre o saldo contábil e o saldo bancário",
  "condicao": "Valor 1: Obter saldo final do exercício, débitos menos créditos, das contas 1.1.1 e 1.1.4, conta corrente 5, para cada conta bancária (Código do Banco, Código da Agência Bancária e Código da Conta Bancária). Valor 2: Obter o valor informado para cada conta bancária no Saldo Bancário. Valor 3: Obter o somatório do Valor da Operação para os Tipos de Operação 01, 04 e 05 MENOS os Tipos de Operação 02, 03 e 06 informados na Conciliação Bancária. Valor Final: Valor 1 - (Valor 2 + Valor 3) <> 0 (diferente de zero). Obs.: Regra aplicada apenas no mês de dezembro.",
  "severidade": "impeditiva",
  "pagina": 564
 },
 {
  "codigo": "CON606",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas",
  "descricao": "Verifica a consistência da movimentação das contas de Ajustes de Exercícios Anteriores",
  "condicao": "Caso haja registro nas contas 2.3.7.1.1.03.00, 2.3.7.1.2.03.00, 2.3.7.1.3.03.00, 2.3.7.1.4.03.00 e 2.3.7.1.5.03.00 com tipo de movimento “01 - Abertura do exercício” e “03 - Encerramento do exercício”.",
  "severidade": "impeditiva",
  "pagina": 564
 },
 {
  "codigo": "CON607",
  "modulo": "Registros Contábeis",
  "fase": "e Associações Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da movimentação das contas de Resultado do Exercício Condição:",
  "condicao": "Caso haja registro nas contas 2.3.7.1.1.01.00, 2.3.7.1.2.01.00, 2.3.7.1.3.01.00, 2.3.7.1.4.01.00 e 2.3.7.1.5.01.00 com tipo de movimento “02 - Movimento mensal”.",
  "severidade": "impeditiva",
  "pagina": 565
 },
 {
  "codigo": "CON608",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da movimentação das contas de Resultado de Exercícios Anteriores",
  "condicao": "Caso haja registro nas contas 2.3.7.1.1.02.00, 2.3.7.1.2.02.00, 2.3.7.1.3.02.00, 2.3.7.1.4.02.00 e 2.3.7.1.5.02.00 com tipo de movimento “02 - Movimento mensal” e “03 - Encerramento do exercício”.",
  "severidade": "impeditiva",
  "pagina": 565
 },
 {
  "codigo": "CON609",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência do Passivo Financeiro",
  "condicao": "Valor 1: Obter o montante da classe 2 - Passivo, com atributo “F - Financeiro”, créditos menos débitos. Valor 2: Obter o montante dos Restos a Pagar não Processados a Liquidar: contas 6.3.1.1, 6.3.1.5 e 6.3.1.7.1, créditos menos débitos. Valor 3: Obter o montante dos Depósitos: contas 2.1.2.1.1.02.05, 2.1.8.1.1, 2.1.8.8, 2.1.8.9.1.97 e 2.1.8.9.2.01.07, créditos menos débitos. Valor 4: Obter o montante dos Restos a Pagar não Processados: contas 5.3.1, débitos menos créditos. Valor 5: Obter o montante dos Restos a Pagar Processados: contas 5.3.2, débitos menos créditos. Valor 6: Obter o saldo da Conta Especial - Precatórios: conta 1.1.3.5.1.08.00, débitos menos créditos. Valor Final: Valor 1 + Valor 2 - Valor 3 - Valor 4 - Valor 5 - Valor 6 <> 0 (diferente de zero) Obs.: Regra aplicada apenas no mês de dezembro.",
  "severidade": "impeditiva",
  "pagina": 565
 },
 {
  "codigo": "CON611",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas",
  "descricao": "Verifica a existência de deduções indevidas na conta contábil específica para a Dedução do Fundeb",
  "condicao": "Caso exista lançamento de receitas (Conta Corrente 1) na conta contábil 6.2.1.3.1.01.00 (-) DEDUÇÃO DO FUNDEB, com exceção das seguintes naturezas de receita: 1.7.1.1.51.1.X (FPM)",
  "severidade": "impeditiva",
  "pagina": 565
 },
 {
  "codigo": "CON616",
  "modulo": "Registros Contábeis",
  "fase": "e Associações 1.7.1.1.52.0.X (ITR) 1.7.2.1.50.0.X (ICMS) 1.7.2.1.51.0.X (IPVA) 1.7.2.1.52.0.X (IPI s/exportação) 1.7.1.9.61.0.X (ICMS - Auxílio Financeiro – Outorga Crédito Tributário) 1.7.2.9.53.0.X (Cota-Parte da Transferência da Compensação Financeira das Perdas com Arrecadação de ICMS - LC nº 194/2022) Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da implantação de saldos do Ativo Financeiro das Fontes de Recurso do FUNDEB",
  "condicao": "Caso a diferença entre débitos e créditos dos lançamentos do tipo de movimento contábil 01 - Abertura do Exercício, do mês de janeiro do exercício atual, seja diferente do saldo final do exercício anterior. Obs.: Verificação conjunta para as Fontes de Recursos do Fundeb (540, 541, 542, 543 e 544).",
  "severidade": "impeditiva",
  "pagina": 566
 },
 {
  "codigo": "CON617",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da implantação de saldos do Passivo Financeiro das Fontes de Recurso do FUNDEB",
  "condicao": "Caso a diferença entre débitos e créditos dos lançamentos do tipo de movimento contábil 01 - Abertura do Exercício, do mês de janeiro do exercício atual, seja diferente do saldo final do exercício anterior. Obs.: Verificação conjunta para as Fontes de Recursos do Fundeb (540, 541, 542, 543 e 544).",
  "severidade": "impeditiva",
  "pagina": 566
 },
 {
  "codigo": "CON618",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da implantação de saldos dos Controles Credores das Fontes de Recurso do FUNDEB",
  "condicao": "Caso a diferença entre débitos e créditos dos lançamentos do tipo de movimento contábil 01 - Abertura do Exercício, do mês de janeiro do exercício atual, seja diferente do saldo final do exercício anterior. Obs. 1: Verificação conjunta para as Fontes de Recursos do Fundeb (540, 541, 542, 543 e 544). Obs. 2: Verificação de forma agrupada para as contas 8.2.1.1.1.01.00 e 8.2.1.1.1.02.00, do mesmo modo como ocorre com a CON205.",
  "severidade": "impeditiva",
  "pagina": 566
 },
 {
  "codigo": "CON619",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da implantação de saldos do Ativo Financeiro das Fontes de Recurso (exceto FUNDEB)",
  "condicao": "Caso a diferença entre débitos e créditos dos lançamentos do tipo de movimento contábil 01 - Abertura do Exercício, do mês de janeiro do exercício atual, seja diferente do saldo final do exercício anterior. Obs.: Verificação para as Fontes de Recursos, exceto as Fontes do Fundeb (540, 541, 542, 543 e 544).",
  "severidade": "impeditiva",
  "pagina": 566
 },
 {
  "codigo": "CON620",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da implantação de saldos do Passivo Financeiro das Fontes de Recurso (exceto FUNDEB)",
  "condicao": "Caso a diferença entre débitos e créditos dos lançamentos do tipo de movimento contábil 01 - Abertura do Exercício, do mês de janeiro do exercício atual, seja diferente do saldo final do exercício anterior. Obs.: Verificação para as Fontes de Recursos, exceto as Fontes do Fundeb (540, 541, 542, 543 e 544).",
  "severidade": "impeditiva",
  "pagina": 567
 },
 {
  "codigo": "CON621",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência da implantação de saldos dos Controles Credores das Fontes de Recurso (exceto FUNDEB)",
  "condicao": "Caso a diferença entre débitos e créditos dos lançamentos do tipo de movimento contábil 01 - Abertura do Exercício, do mês de janeiro do exercício atual, seja diferente do saldo final do exercício anterior. Obs. 1: Verificação para as Fontes de Recursos, exceto as Fontes do Fundeb (540, 541, 542, 543 e 544). Obs. 2: Verificação de forma agrupada para as contas 8.2.1.1.1.01.00 e 8.2.1.1.1.02.00, do mesmo modo como ocorre com a CON205.",
  "severidade": "impeditiva",
  "pagina": 567
 },
 {
  "codigo": "CON622",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a dedução de 20% para a formação do FUNDEB na arrecadação da receita de ICMS - Auxílio Financeiro – Outorga Crédito Tributário ICMS – Art.5º, Inciso V, EC nº 123/2022",
  "condicao": "Valor 1: Obter movimento conta 6.2.1.2.0.00.00 - Receita Realizada, combinado com a Tabela Conta Corrente 1, Receita 1.7.1.9.61.0.X (créditos menos débitos). Valor 2: Obter movimento conta 6.2.1.3.1.01.00 - (-) FUNDEB, combinado com a Tabela Conta Corrente 1, Receita 1.7.1.9.61.0.X (débitos menos créditos). Valor Final: Caso o Valor 2 não represente 20% do Valor 1.",
  "severidade": "impeditiva",
  "pagina": 567
 },
 {
  "codigo": "CON623",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a contabilização da despesa liquidada",
  "condicao": "Valor 1: Apurar, para o ano atual, a soma dos lançamentos contábeis a crédito menos os lançamentos contábeis a débito das contas contábeis 6.2.2.1.3.03.00 (Crédito empenhado liquidado a pagar) e 6.2.2.1.3.04.00 (Crédito empenhado liquidado pago), para o tipo de movimento contábil 02. Valor 2: Apurar, para o ano atual, a soma do valor da Liquidação menos o Estorno da Liquidação. Valor Final: Caso o Valor 1 seja diferente do Valor 2.",
  "severidade": "impeditiva",
  "pagina": 567
 },
 {
  "codigo": "CON624",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a contabilização da despesa paga",
  "condicao": "Valor 1: Apurar, para o ano atual, a soma dos lançamentos contábeis a crédito menos os lançamentos contábeis a débito da conta contábil 6.2.2.1.3.04.00 (Crédito empenhado liquidado pago), para o tipo de movimento contábil 02. Valor 2: Apurar, para o ano atual, a soma do valor do Pagamento do Empenho menos o Estorno do Pagamento do Empenho. Valor Final: Caso o Valor 1 seja diferente do Valor 2.",
  "severidade": "impeditiva",
  "pagina": 567
 },
 {
  "codigo": "CON627",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a existência da contabilização das Dedução do Fundeb na conta contábil correta Verificação: Não permitir que as naturezas de receitas, abaixo elencadas, sejam enviadas nas contas contábeis 6.2.1.3.2.00.00 – RENÚNCIA e 6.2.1.3.9.00.00 – OUTRAS DEDUÇÕES DA RECEITA REALIZADA, se não possuir valor registrado na conta contábil 6.2.1.3.1.01.00 – FUNDEB, para o mesmo mês. Aplicação para as seguintes naturezas de receitas: 1.7.1.1.51.1.X (FPM) 1.7.1.1.52.0.X (ITR) 1.7.2.1.50.0.X (ICMS) 1.7.2.1.51.0.X (IPVA) 1.7.2.1.52.0.X (IPI Exportação) 1.7.1.9.61.0.X (ICMS - Auxílio Financeiro – Outorga Crédito Tributário) 1.7.2.9.53.0.X (Cota-Parte da Transferência da Compensação Financeira das Perdas com Arrecadação de ICMS - LC nº 194/2022)",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 568
 },
 {
  "codigo": "CON628",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a Dedução de 20% para a formação do FUNDEB na arrecadação da receita de Perdas com Arrecadação de ICMS - LC nº 194/2022",
  "condicao": "Valor 1: Obter movimento conta 6.2.1.2.0.00.00 - Receita Realizada, combinado com a Tabela Conta Corrente 1, Receita 1.7.2.9.53.0.X (créditos menos débitos). Valor 2: Obter movimento conta 6.2.1.3.1.01.00 - (-) FUNDEB, combinado com a Tabela Conta Corrente 1, Receita 1.7.2.9.53.0.X (débitos menos créditos). Valor Final: Caso o Valor 2 não represente 20% do Valor 1.",
  "severidade": "impeditiva",
  "pagina": 568
 },
 {
  "codigo": "CON629",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica o tipo de dedução informado na conta contábil 6.2.1.3.1.01.00 ( - ) FUNDEB Verificação: Para os lançamentos contábeis vinculados à conta contábil 6.2.1.3.1.01.00 ( - ) FUNDEB, os dois primeiros caracteres da conta corrente (Conta Corrente 1 - Célula da Receita) obrigatoriamente deverão representar o código 95 (Tabela Básica 53 - Tipo de Dedução da Receita).",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 568
 },
 {
  "codigo": "CON630",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica o tipo de dedução informado na conta contábil 6.2.1.3.2.00.00 ( - ) RENÚNCIA Verificação: Para os lançamentos contábeis vinculados à conta contábil 6.2.1.3.2.00.00 ( - ) RENÚNCIA, os dois primeiros caracteres da conta corrente (Conta Corrente 1 - Célula da Receita) obrigatoriamente deverão representar o código 91 (Tabela Básica 53 - Tipo de Dedução da Receita).",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 568
 },
 {
  "codigo": "CON631",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica o tipo de dedução informado na conta contábil 6.2.1.3.9.00.00 ( - ) OUTRAS DEDUÇÕES DA RECEITA REALIZADA Verificação: Para os lançamentos contábeis vinculados à conta contábil 6.2.1.3.9.00.00 ( - ) OUTRAS DEDUÇÕES DA RECEITA REALIZADA, os dois primeiros caracteres da conta corrente (Conta Corrente 1 - Célula da Receita) obrigatoriamente deverão representar um dos códigos da Tabela Básica 53 - Tipo de Dedução da Receita, com exceção dos códigos 91 e 95.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 569
 },
 {
  "codigo": "CON634",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a inversão de saldos de conta corrente vinculados às contas contábeis de Restos a Pagar",
  "condicao": "Caso o detalhamento (conta corrente) das contas contábeis 5.3.X apresente saldo credor, ou o detalhamento (conta corrente) das contas contábeis 6.3.X apresente saldo devedor.",
  "severidade": "impeditiva",
  "pagina": 569
 },
 {
  "codigo": "CON635",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência de saldos da Dívida Ativa Tributária e Não Tributária Validação 1) Verifica a consistência no saldo da Dívida Ativa Tributária (Ativo Circulante)",
  "condicao": "Valor 1: saldo da Dívida Ativa Tributária (Ativo Circulante) - conta contábil 1.1.2.5. Valor 2: saldo das Perdas Estimadas em Crédito de Dívida Ativa Tributária (Ativo Circulante) - conta contábil 1.1.2.9.X.04.00. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Validação 2) Verifica a consistência no saldo da Dívida Ativa Não Tributária (Ativo Circulante) Valor 1: saldo da Dívida Ativa Não Tributária (Ativo Circulante) - conta contábil 1.1.2.6. Valor 2: saldo das Perdas Estimadas em Crédito de Dívida Ativa Não Tributária (Ativo Circulante) - conta contábil 1.1.2.9.X.05. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Validação 3) Verifica a consistência no saldo da Dívida Ativa Tributária (Ativo Não Circulante) Valor 1: saldo da Dívida Ativa Tributária (Ativo Não Circulante) - conta contábil 1.2.1.1.X.04. Valor 2: saldo do Ajuste de Perdas da Dívida Ativa Tributária (Ativo Não Circulante) - conta contábil 1.2.1.1.X.99.04. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Validação 4) Verifica a consistência no saldo da Dívida Ativa Não Tributária (Ativo Não Circulante) Valor 1: saldo da Dívida Ativa Não Tributária (Ativo Não Circulante) - conta contábil 1.2.1.1.X.05. Valor 2: saldo do Ajuste de Perdas da Dívida Ativa Não Tributária (Ativo Não Circulante) - conta contábil 1.2.1.1.X.99.05. Valor Final: Caso o Valor 1 seja inferior ao Valor 2.",
  "severidade": "impeditiva",
  "pagina": 569
 },
 {
  "codigo": "CON636",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência de saldos dos Créditos Tributários a Receber Validação 1) Verifica a consistência no saldo dos Créditos Tributários a Receber (Ativo Circulante)",
  "condicao": "Valor 1: saldo dos Créditos Tributários a Receber (Ativo Circulante) - conta contábil 1.1.2.1. Valor 2: saldo das Perdas Estimadas em Créditos Tributários a Receber (Ativo Circulante) - conta contábil 1.1.2.9.X.01.00. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Validação 2) Verifica a consistência no saldo dos Créditos Tributários a Receber (Ativo Não Circulante) Valor 1: saldo dos Créditos Tributários a Receber (Ativo Não Circulante) - conta contábil 1.2.1.1.X.01. Valor 2: saldo das Perdas Estimadas em Créditos Tributários a Receber (Ativo Não Circulante) - conta contábil 1.2.1.1.X.99.01. Valor Final: Caso o Valor 1 seja inferior ao Valor 2.",
  "severidade": "impeditiva",
  "pagina": 570
 },
 {
  "codigo": "CON637",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência de saldos dos Bens Móveis do Ativo Imobilizado com suas respectivas Depreciações Acumuladas Verifica a consistência no saldo das Máquinas, Aparelhos, Equipamentos e Ferramentas",
  "condicao": "Valor 1: saldo da conta contábil 1.2.3.1.1.01.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.01.01. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Verifica a consistência no saldo dos Bens de Informática Valor 1: saldo da conta contábil 1.2.3.1.1.02.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.01.02. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Verifica a consistência no saldo dos Móveis e Utensílios Valor 1: saldo da conta contábil 1.2.3.1.1.03.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.01.03. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Verifica a consistência no saldo dos Materiais Culturais, Educacionais e de Comunicação Valor 1: saldo da conta contábil 1.2.3.1.1.04.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.01.04. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Verifica a consistência no saldo dos Veículos Valor 1: saldo da conta contábil 1.2.3.1.1.05.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.01.05. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Verifica a consistência no saldo das Peças e Conjuntos de Reposição Valor 1: saldo da conta contábil 1.2.3.1.1.06.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.01.06. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Verifica a consistência no saldo dos Bens Móveis em Andamento Valor 1: saldo da conta contábil 1.2.3.1.1.07.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.01.07. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Verifica a consistência no saldo dos Bens Móveis em Almoxarifado Valor 1: saldo da conta contábil 1.2.3.1.1.08.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.01.08. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Verifica a consistência no saldo dos Armamentos Valor 1: saldo da conta contábil 1.2.3.1.1.09.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.01.09. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Verifica a consistência no saldo dos Semoventes Valor 1: saldo da conta contábil 1.2.3.1.1.10.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.01.10. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Verifica a consistência no saldo dos Demais Bens Móveis Valor 1: saldo da conta contábil 1.2.3.1.1.99.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.01.99. Valor Final: Caso o Valor 1 seja inferior ao Valor 2.",
  "severidade": "impeditiva",
  "pagina": 570
 },
 {
  "codigo": "CON638",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência de saldos dos Bens Imóveis do Ativo Imobilizado com suas respectivas Depreciações Acumuladas Verifica a consistência no saldo dos Bens de Uso Especial",
  "condicao": "Valor 1: saldo da conta contábil 1.2.3.2.1.01.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.02.01. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Verifica a consistência no saldo dos Bens Dominicais Valor 1: saldo da conta contábil 1.2.3.2.1.04.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.02.02. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Verifica a consistência no saldo dos Bens de Uso Comum do Povo Valor 1: saldo da conta contábil 1.2.3.2.1.05.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.02.03. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Verifica a consistência no saldo dos Bens Imóveis em Andamento Valor 1: saldo da conta contábil 1.2.3.2.1.06.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.02.04. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Verifica a consistência no saldo das Instalações Valor 1: saldo da conta contábil 1.2.3.2.1.07.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.02.05. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Verifica a consistência no saldo das Benfeitorias em Propriedades de Terceiros Valor 1: saldo da conta contábil 1.2.3.2.1.08.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.02.06. Valor Final: Caso o Valor 1 seja inferior ao Valor 2. Verifica a consistência no saldo dos Demais Bens Imóveis Valor 1: saldo da conta contábil 1.2.3.2.1.99.XX. Valor 2: saldo da conta contábil 1.2.3.8.1.02.99. Valor Final: Caso o Valor 1 seja inferior ao Valor 2.",
  "severidade": "impeditiva",
  "pagina": 571
 },
 {
  "codigo": "CON639",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis",
  "descricao": "Verifica a inversão de saldos de conta corrente vinculados",
  "condicao": "Caso o detalhamento (conta corrente) das contas contábeis 1.1.2.1.X, 1.1.2.5.X, 1.1.2.6.X, 1.1.2.9.X.01.XX, 1.1.2.9.X.04.XX, 1.1.2.9.X.05.XX, 1.2.1.1.X.01.XX, Municipais, exceto Empresas e Associações às contas contábeis de Créditos Tributários a Receber e da Dívida Ativa 1.2.1.1.X.04.XX, 1.2.1.1.X.05.XX, 1.2.1.1.X.99.01.XX, 1.2.1.1.X.99.04.XX, 1.2.1.1.X.99.05.XX apresente saldo invertido em relação à natureza do saldo da conta contábil.",
  "severidade": "impeditiva",
  "pagina": 572
 },
 {
  "codigo": "CON640",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a existência de movimentação contábil da folha de pagamento Aplicar somente para Prefeitura e Câmara.",
  "condicao": "Caso, no mês, não existir liquidações de empenhos relacionados ao Elemento de Despesa 11 - Vencimentos e Vantagens Fixas do Pessoal Civil, ou lançamentos credores com o tipo de movimento 2 - movimento mensal (sem considerar os estornos) na conta contábil 8.6.3.3.1 - DESPESA COM PESSOAL NÃO EXECUTADA ORÇAMENTARIAMENTE.",
  "severidade": "impeditiva",
  "pagina": 573
 },
 {
  "codigo": "CON641",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a utilização de receitas incompatíveis para municípios Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso o detalhamento (conta corrente) das contas contábeis 6.2.1.2.0.00.00, 6.2.1.3.1.01.00, 6.2.1.3.2.00.00 e 6.2.1.3.9.00.00, vinculadas à conta corrente 1 – Célula da Receita, apresente saldo, antes do encerramento do exercício (desconsidera-se o movimento de encerramento do exercício - tipo de movimento igual a 3) para as naturezas de receita que são de uso exclusivo da União, do Distrito Federal e dos Estados, e que, portanto, não podem ser utilizadas pelos Municípios. A relação das Naturezas de Receita incompatíveis para municípios está descrita no Quadro 9 - Naturezas de Receita incompatíveis para Municípios (quadros que acompanham o layout dos arquivos).",
  "severidade": "impeditiva",
  "pagina": 573
 },
 {
  "codigo": "CON642",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a compatibilidade do Código de Acompanhamento da Execução Orçamentária com a Fonte de Recursos",
  "condicao": "Caso a Fonte de Recursos, informada no Empenho, não seja compatível com o Código de Acompanhamento da Execução Orçamentária. A compatibilidade esperada está descrita na aba \"FR x CO\" do arquivo \"Destinação da Receita Pública 2025\", disponível na Documentação Contábil 2025.",
  "severidade": "nao_impeditiva",
  "pagina": 573
 },
 {
  "codigo": "CON643",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a compatibilidade do Código de Acompanhamento da Execução Orçamentária com a Função de Governo",
  "condicao": "Caso o Código de Acompanhamento da Execução Orçamentária, informado no Empenho, não seja compatível com a Função de Governo. A compatibilidade esperada está descrita no Quadro 11 - Código de Acompanhamento da Execução Orçamentária x Função de Governo (quadros que acompanham o layout dos arquivos).",
  "severidade": "nao_impeditiva",
  "pagina": 573
 },
 {
  "codigo": "CON644",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a compatibilidade da Natureza de Receita com a Fonte de Recursos Aplicar para a esfera estadual e municipal (exceto empresas)",
  "condicao": "Caso exista saldo arrecadado (contas contábeis 6.2.1.2.0.00.00, 6.2.1.3.1.01.00, 6.2.1.3.2.00.00 e 6.2.1.3.9.00.00, desconsiderando-se o movimento de encerramento do exercício - tipo de movimento igual a 3) para Naturezas de Receita que não sejam compatíveis com a Fonte de Recursos informada na arrecadação. A compatibilidade esperada está descrita no Quadro 12 - Natureza de Receita x Fonte de Recursos (quadros que acompanham o layout dos arquivos).",
  "severidade": "impeditiva",
  "pagina": 574
 },
 {
  "codigo": "CON645",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a existência de Despesas de Capital vinculadas ao Marcador (CO) 1070 - Remuneração dos profissionais da educação básica em efetivo exercício",
  "condicao": "Caso exista saldo empenhado para empenhos vinculados à Despesa de Capital (natureza de despesa 4.X) e ao Código de Acompanhamento da Execução Orçamentária 1070 - Identificação do percentual aplicado no pagamento da remuneração dos profissionais da educação básica em efetivo exercício.",
  "severidade": "nao_impeditiva",
  "pagina": 574
 },
 {
  "codigo": "CON647",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a existência de empenhos relacionados a benefícios previdenciários do Poder Legislativo",
  "condicao": "Caso, durante o mês, não houver empenhos associados aos Códigos de Acompanhamento da Execução Orçamentária 1121 ou 2121, mas houver empenhos vinculados às Fontes de Recursos 800 ou 801.",
  "severidade": "nao_impeditiva",
  "pagina": 574
 },
 {
  "codigo": "CON648",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência entre o superávit financeiro do exercício anterior e os empenhos do exercício atual Verificação executada para cada Fonte de Recursos (XXX)",
  "condicao": "Valor 1: Obter o valor do Superávit Financeiro do Exercício Anterior (crédito menos débito, tipo de movimento 1 – abertura do exercício, contas 8.2.1.1.1.01 - DISPONIBILIDADE POR DESTINAÇÃO DE RECURSOS – DISPONÍVEL e 8.2.1.1.1.02.00 DISPONIBILIDADE POR DESTINAÇÃO DE RECURSOS - CRÉDITOS) Valor 2: Obter o valor do Cancelamento de Restos a Pagar* (crédito menos débito, tipo de movimento 2 – movimento mensal, das contas 6.3.1.9 RP - NÃO PROCESSADOS CANCELADOS e 6.3.2.9 - RP PROCESSADOS CANCELADOS) Valor 3: Obter o valor Empenhado (crédito menos débito, tipo de movimento 2 – movimento mensal, da conta 6.2.2.1.3. CRÉDITO UTILIZADO) para o Grupo Fonte 2 - Recursos de Exercícios Anteriores Valor Final: Se Valor 3 maior que (Valor 1 + Valor 2). Condição: Caso o valor empenhado para o grupo fonte 2 (Recursos de Exercícios Anteriores) seja maior que o superávit financeiro do exercício anterior somado aos cancelamentos de restos a pagar. *Os cancelamentos de restos a pagar devem ser somados em função do prejulgado 2202.",
  "severidade": "nao_impeditiva",
  "pagina": 574
 },
 {
  "codigo": "CON649",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência entre a despesa com pessoal não executada orçamentariamente e as obrigações decorrentes de execução sem respaldo orçamentário",
  "condicao": "Valor 1: Obter o saldo da Despesa com Pessoal Não Executada Orçamentariamente (crédito menos débito, todos os tipos de movimento, conta 8.6.3.3.1.00.00 DESPESA COM PESSOAL NÃO EXECUTADA ORÇAMENTARIAMENTE). Valor 2: Obter o saldo das Obrigações decorrentes de Execução sem Respaldo Orçamentário (crédito menos débito, todos os tipos de movimento, das contas 2.1.8.9.X.96.00 OBRIGAÇÕES DECORRENTES DE EXECUÇÃO DE DESPESA SEM RESPALDO ORÇAMENTÁRIO, com Grupo de Natureza Despesa igual a 1 na Conta Corrente 19). Valor Final: Se Valor 1 for diferente do Valor 2.",
  "severidade": "nao_impeditiva",
  "pagina": 575
 },
 {
  "codigo": "CON659",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a utilização da fonte de recursos exclusiva dos Consórcios Públicos",
  "condicao": "Caso existam registros contábeis vinculados à fonte de recursos 880 - Recursos Próprios dos Consórcios - em Unidade Gestora diferente de Consórcio Público.",
  "severidade": "nao_impeditiva",
  "pagina": 575
 },
 {
  "codigo": "CON661",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a existência de saldo contábil para conta bancária inativa",
  "condicao": "Caso o detalhamento (conta corrente) da conta contábil bancária (conta corrente 5) apresente saldo vinculado à conta bancária que não está ativa. Obs.: Alerta até a remessa de Março, e Impeditivo para os meses seguintes.",
  "severidade": "impeditiva",
  "pagina": 575
 },
 {
  "codigo": "CON663",
  "modulo": "Registros Contábeis",
  "fase": "Registros",
  "descricao": "Verifica a consistência dos",
  "condicao": "Caso o detalhamento (conta corrente) da conta contábil 5.3.1.7 apresente saldo Contábeis Municipais, exceto Empresas e Associações valores que serão inscritos em restos a pagar não processados – inscrição no exercício devedor diferente do saldo credor do detalhamento (conta corrente) da conta contábil 6.3.1.7. Obs.: Regra aplicada apenas no mês de dezembro.",
  "severidade": "impeditiva",
  "pagina": 575
 },
 {
  "codigo": "CON664",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência dos valores que serão inscritos em restos a pagar processados – inscrição no exercício",
  "condicao": "Caso o detalhamento (conta corrente) da conta contábil 5.3.2.7 apresente saldo devedor diferente do saldo credor do detalhamento (conta corrente) da conta contábil 6.3.2.7. Obs.: Regra aplicada apenas no mês de dezembro.",
  "severidade": "impeditiva",
  "pagina": 576
 },
 {
  "codigo": "CON665",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência dos valores que serão inscritos em restos a pagar não processados – inscrição de exercícios anteriores",
  "condicao": "Caso o detalhamento (conta corrente) da conta contábil 5.3.1.2 apresente saldo devedor diferente do saldo credor do detalhamento (conta corrente) das contas contábeis 6.3.1.1 e 6.3.1.2. Obs.: Regra aplicada apenas no mês de dezembro.",
  "severidade": "impeditiva",
  "pagina": 576
 },
 {
  "codigo": "CON666",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência dos valores que serão inscritos em restos a pagar processados – inscrição de exercícios anteriores",
  "condicao": "Caso o detalhamento (conta corrente) da conta contábil 5.3.2.2 apresente saldo devedor diferente do saldo credor do detalhamento (conta corrente) da conta contábil 6.3.2.1. Obs.: Regra aplicada apenas no mês de dezembro.",
  "severidade": "impeditiva",
  "pagina": 576
 },
 {
  "codigo": "CON668",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a utilização de receitas de rendimento de aplicação financeira do RPPS",
  "condicao": "Caso a natureza de receita 1.3.2.1.04.0.X esteja sendo utilizada em Unidade Gestora diferente de RPPS.",
  "severidade": "nao_impeditiva",
  "pagina": 576
 },
 {
  "codigo": "CON669",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a arrecadação de impostos em Consórcio Público",
  "condicao": "Caso a natureza de receita 1.1.1.X esteja sendo utilizada em Unidade Gestora do tipo Consórcio Público.",
  "severidade": "nao_impeditiva",
  "pagina": 576
 },
 {
  "codigo": "CON676",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a arrecadação intraorçamentária de Impostos",
  "condicao": "Caso exista valor arrecadado para a natureza de receita 7.1.1.X.",
  "severidade": "nao_impeditiva",
  "pagina": 577
 },
 {
  "codigo": "CON677",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica os saldos de Inscrição de Restos a Pagar e de Resultado do Exercício ao final de janeiro",
  "condicao": "Caso as contas contábeis 2.3.7.1.X.01, 5.3.1.7.X e 5.3.2.7.X possuam saldos correntes e/ou contábeis diferente de zero no mês de janeiro.",
  "severidade": "impeditiva",
  "pagina": 577
 },
 {
  "codigo": "CON678",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a consistência do saldo final das contas de Disponibilidade por Destinação de Recursos Comprometida por Consignações/Retenções e por Entradas Compensatórias",
  "condicao": "Valor 1: Obter o saldo das contas contábeis 8.2.1.1.3.02 e 8.2.1.1.3.03. Valor 2: Obter o saldo das contas 2.1.8.8.1, 2.1.8.8.3, 2.1.8.8.4, 2.1.8.8.5 e 2.1.8.9.2.01.07. Valor Final: Se Valor 1 for diferente do Valor 2.",
  "severidade": "nao_impeditiva",
  "pagina": 577
 },
 {
  "codigo": "CON679",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica se a dedução da receita é superior ao valor arrecadado Verificação executada para cada Natureza de Receita.",
  "condicao": "Valor 1: Obter o saldo da conta contábil 6.2.1.2.0 RECEITA REALIZADA. Valor 2: Obter o saldo da conta contábil 6.2.1.3.0 (-) DEDUÇÕES DA RECEITA ORÇAMENTÁRIA. Valor Final: Se Valor 1 for inferior ao Valor 2.",
  "severidade": "impeditiva",
  "pagina": 577
 },
 {
  "codigo": "CON680",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a existência de arrecadação de receita orçamentária em Câmara de Vereadores",
  "condicao": "Caso exista valor arrecadado de receita orçamentária em Unidade Gestora do tipo Câmara de Vereadores.",
  "severidade": "nao_impeditiva",
  "pagina": 577
 },
 {
  "codigo": "CON681",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais,",
  "descricao": "Verifica a compatibilidade da Natureza de Receita com o Código de Acompanhamento da",
  "condicao": "Caso exista valor arrecadado para Naturezas de Receita que não sejam compatíveis com o Código de Acompanhamento da Execução Orçamentária informado na arrecadação. exceto Empresas e Associações Execução Orçamentária A compatibilidade esperada é a seguinte: CO 3101 com NR 1.7.1 ou 2.4.1; CO 3110 com NR 1.7.1 ou 2.4.1; CO 3111 com NR 1.7.1 ou 2.4.1; CO 3120 com NR 1.7.1 ou 2.4.1; CO 3121 com NR 1.7.1 ou 2.4.1; CO 3130 com NR 1.7.1 ou 2.4.1; CO 3140 com NR 1.7.1 ou 2.4.1; CO 3201 com NR 1.7.2 ou 2.4.2; CO 3202 com NR 1.7.3 ou 2.4.3; CO 3210 com NR 1.7.2 ou 2.4.2; CO 3211 com NR 1.7.2 ou 2.4.2; CO 3220 com NR 1.7.2 ou 2.4.2; CO 3221 com NR 1.7.2 ou 2.4.2; CO 7001 com NR 2.2; CO 7002 com NR 2.2. Obs.: Alerta até a remessa de Novembro e Impeditivo para os dados relativos ao mês de Dezembro.",
  "severidade": "impeditiva",
  "pagina": 577
 },
 {
  "codigo": "CON684",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a existência de empenhos vinculados ao FUNDEB 70%",
  "condicao": "Caso, no mês, existam empenhos orçamentários vinculados à Fonte de Recursos 540 e nenhum deles esteja vinculado ao Código de Acompanhamento da Execução Orçamentária 1070.",
  "severidade": "nao_impeditiva",
  "pagina": 578
 },
 {
  "codigo": "CON685",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a existência de empenhos vinculados à Educação (Mínimo Constitucional de 25%)",
  "condicao": "Caso, no mês, existam empenhos orçamentários vinculados à Função de Governo 12 e nenhum deles esteja vinculado ao Código de Acompanhamento da Execução Orçamentária 1001.",
  "severidade": "nao_impeditiva",
  "pagina": 578
 },
 {
  "codigo": "CON686",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais,",
  "descricao": "Verifica a existência de empenhos do FUNDEB vinculados a Inativos e Pensionistas",
  "condicao": "Caso, no mês, existam empenhos orçamentários vinculados às Fonte de Recursos do FUNDEB (540, 541, 542 ou 543) com Elemento de Despesa de Inativos e Pensionistas (01 ou 03)",
  "severidade": "nao_impeditiva",
  "pagina": 578
 },
 {
  "codigo": "CON687",
  "modulo": "Registros Contábeis",
  "fase": "exceto Empresas e Associações Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a existência de empenhos vinculados à Saúde (Mínimo Constitucional de 15%)",
  "condicao": "Caso, no mês, existam empenhos orçamentários vinculados à Função de Governo 10 e nenhum deles esteja vinculado ao Código de Acompanhamento da Execução Orçamentária 1002.",
  "severidade": "nao_impeditiva",
  "pagina": 579
 },
 {
  "codigo": "CON690",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a existência de arrecadações vinculadas ao FUNDEB - VAAF",
  "condicao": "Caso exista valor arrecadado vinculado à fonte de recursos 541 - Transferências do FUNDEB - Complementação da União - VAAF.",
  "severidade": "impeditiva",
  "pagina": 579
 },
 {
  "codigo": "CON691",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica se os empenhos de serviços de terceiros são compatíveis com o tipo de pessoa do credor Verificação executada para cada Empenho",
  "condicao": "Caso o empenho esteja vinculado ao elemento de despesa 36 - Outros Serviços de Terceiros - Pessoa Física, exceto o subelemento 07 - Estagiários, e o tipo de pessoa (tabela 40 do e-Sfinge) seja diferente de 01 - Pessoa Física ou 04 - Pessoa Física (Estrangeiro). Caso o empenho esteja vinculado ao elemento de despesa 39 - Outros Serviços de Terceiros - Pessoa Jurídica, exceto o subelemento 96 – Pagamento Antecipado, e o tipo de pessoa (tabela 40 do e-Sfinge) seja diferente de 02 - Pessoa Jurídica ou 03 - Identificação Internacional (Empresas). Valor Final: Se Valor 1 for diferente do Valor 2.",
  "severidade": "nao_impeditiva",
  "pagina": 579
 },
 {
  "codigo": "RNE152",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a existência de lançamentos contábeis de abertura do exercício",
  "condicao": "Caso existam registros contábeis vinculados ao tipo de movimento 01 (abertura do exercício) em mês diferente de janeiro, ou em mês que não represente a data de início de funcionamento da Unidade Gestora.",
  "severidade": "impeditiva",
  "pagina": 580
 },
 {
  "codigo": "RNE153",
  "modulo": "Registros Contábeis",
  "fase": "Registros Contábeis Municipais, exceto Empresas e Associações",
  "descricao": "Verifica a existência de lançamentos contábeis de encerramento do exercício",
  "condicao": "Caso não existam registros contábeis vinculados ao tipo de movimento 03 (encerramento do exercício) no mês de dezembro, ou em mês que represente a data de término de funcionamento da Unidade Gestora.",
  "severidade": "impeditiva",
  "pagina": 580
 },
 {
  "codigo": "CON071",
  "modulo": "Gestão Fiscal",
  "fase": "Publicidade Relatório Fiscal",
  "descricao": "Verifica a existência de publicidade do RREO Verifica a existência de registro indicando a publicidade do Relatório Resumido da Execução Orçamentária para o bimestre correspondente.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 581
 },
 {
  "codigo": "CON072",
  "modulo": "Gestão Fiscal",
  "fase": "Publicidade Relatório Fiscal",
  "descricao": "Verifica a existência de publicidade do RGF Verifica a existência de registro indicando a publicidade do Relatório de Gestão Fiscal para o quadrimestre correspondente.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 581
 },
 {
  "codigo": "CON074",
  "modulo": "Gestão Fiscal",
  "fase": "Componente Fiscal",
  "descricao": "Verifica existência de componentes obrigatórios Verifica a existência de registro de componente fiscal obrigatório para o período.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 581
 },
 {
  "codigo": "CON076",
  "modulo": "Gestão Fiscal",
  "fase": "Gestão Fiscal",
  "descricao": "Verifica totalizadores informados Gestão Fiscal Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase Gestão Fiscal.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 581
 },
 {
  "codigo": "CON077",
  "modulo": "Gestão Fiscal",
  "fase": "Componente Fiscal",
  "descricao": "Verifica a existência de valores com infração ao art. 33 da LC 101/00 Condição:",
  "condicao": "Caso o componente 6098 tenha valor diferente de zero. Mensagem: \"Existe valor informado diferente de zero para o componente 6098, o que representa que o município contratou operações de crédito com infração ao art. 33 da LC 101/00.\"",
  "severidade": "nao_impeditiva",
  "pagina": 581
 },
 {
  "codigo": "CON711",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica a consistência entre as datas de dedução de tributos em relação à data do respectivo lançamento Aplicável somente à unidade gestora Prefeitura Condições: a)",
  "condicao": "Caso a data do lançamento de crédito tributário seja maior que a data de suas revisões, até o mês; b) Caso a data do lançamento de crédito tributário seja maior que a data de suas baixas, até o mês; c) Caso a data do lançamento de crédito tributário seja maior que a data de suas arrecadações, até o mês.",
  "severidade": "nao_impeditiva",
  "pagina": 582
 },
 {
  "codigo": "CON730",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica totalizadores informados do Tributário Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase Tributário.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 582
 },
 {
  "codigo": "CON731",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica a existência de Baixa dos Créditos Tributários e Não Tributários em virtude de migração de Sistema de TI Verifica a existência de uma baixa de créditos tributários com tipo \"12 - Zerar saldo em virtude de migração de Sistema de TI\" para o campo \"Lançamento do Crédito Tributário original\" em um Lançamento do Crédito Tributário com tipo de operação \"04 - Implantação de Saldos em virtude de migração de Sistema de TI\".",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 582
 },
 {
  "codigo": "CON732",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica se o Tipo da Natureza de Receita é compatível com o Tipo de Arrecadação",
  "condicao": "Caso o Tipo da Natureza da Receita não seja compatível com o Tipo de Arrecadação, ambos informados no Diário Geral de Arrecadação. A compatibilidade esperada está descrita no Quadro 8 - Tipo da Natureza de Receita x Tipo de Arrecadação (quadros que acompanham o layout dos arquivos).",
  "severidade": "nao_impeditiva",
  "pagina": 582
 },
 {
  "codigo": "CON733",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica se a Natureza de Receita informada no Diário Geral de Arrecadação é compatível com o Tipo de Crédito informado no Lançamento de Crédito Tributário",
  "condicao": "Caso a Natureza de Receita, informada no Diário Geral de Arrecadação, não seja compatível com o Tipo de Crédito, informado no Lançamento de Crédito Tributário. A compatibilidade esperada está descrita no Quadro 7 - Natureza de Receita x Tipo de Crédito (quadros que acompanham o layout dos arquivos).",
  "severidade": "nao_impeditiva",
  "pagina": 582
 },
 {
  "codigo": "CON734",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica a existência de registros do Diário de Arrecadação Aplicável somente à unidade gestora Prefeitura",
  "condicao": "Caso o pacote de dados não contenha registros do Diário de Arrecadação.",
  "severidade": "impeditiva",
  "pagina": 582
 },
 {
  "codigo": "CON735",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica a existência de Estorno e Restituição em valor superior ao da Arrecadação Verifica, para cada código de operação da arrecadação, se o somatório de estorno e de restituição é maior que o valor arrecado.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 583
 },
 {
  "codigo": "CON736",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica a existência de Estorno de Baixa em valor superior ao da Baixa Verifica, para cada código de lançamento do crédito tributário, se o somatório do valor estornado da baixa é maior que o valor original da baixa.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 583
 },
 {
  "codigo": "CON737",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica a existência de Saldo Negativo dos Lançamentos de Crédito Tributário Verifica, para cada código de lançamento do crédito tributário, se o valor do lançamento, mais as suas respectivas revisões, estão menores que o valor das baixas, mais as arrecadações (exceto o tipo de arrecadação 05 - Pagamento a Maior).",
  "condicao": "",
  "severidade": "nao_impeditiva",
  "pagina": 583
 },
 {
  "codigo": "CON738",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica lançamentos vinculados a contribuinte que tenha o mesmo CNPJ da Unidade Gestora Verifica, para cada código de lançamento do crédito tributário, se o contribuinte informado possui o mesmo CNPJ da Unidade Gestora que está enviando os dados. Verificação não é aplicável se o tipo de crédito do lançamento for igual a 14 - ISS (Retido).",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 583
 },
 {
  "codigo": "CON750",
  "modulo": "Tributário",
  "fase": "Nota Fiscal de Serviço",
  "descricao": "Verifica totalizadores informados em Nota Fiscal de Serviço Apura a quantidade de registros cadastrados em tabelas envolvidas com Informação/Fase Nota Fiscal de Serviço.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 583
 },
 {
  "codigo": "CON751",
  "modulo": "Tributário",
  "fase": "Nota Fiscal de Serviço",
  "descricao": "Verifica a consistência dos valores da Nota Fiscal de Serviço",
  "condicao": "Caso a Base de Cálculo for diferente ao valor do seguinte cálculo: Soma dos itens da fórmula: [Valor do Serviço (Item) * Quantidade do Serviço (Item)] - Desconto Incondicionado (Item) - Valor das Deduções (Item). Caso o Valor do ISS (Nota Fiscal de Serviço) seja diferente ao valor do seguinte cálculo: Soma dos itens da fórmula: Valor do ISS (Item). Verifica se o Valor do ISS (Item) é igual ao valor do seguinte cálculo: [Valor do Serviço (Item) * Quantidade do Serviço (Item) - Desconto Incondicionado (Item) - Valor das Deduções (Item)] * Alíquota/100 e Tipo Exigibilidade ISS diferente de: 2 - Não incidência 3 – Isenção 4 – Exportação 6 – Exigibilidade Suspensa por Decisão Judicial 7 – Exigibilidade Suspensa por Processo Administrativo 9 - ISS Optante do Simples",
  "severidade": "nao_impeditiva",
  "pagina": 583
 },
 {
  "codigo": "CON752",
  "modulo": "Tributário",
  "fase": "Nota Fiscal de Serviço",
  "descricao": "Verifica a ocorrência de Item na Nota Fiscal de Serviço",
  "condicao": "Caso exista uma Nota Fiscal de Serviço sem Item.",
  "severidade": "impeditiva",
  "pagina": 584
 },
 {
  "codigo": "CON760",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica a Data da Operação do Diário Geral de Arrecadação",
  "condicao": "Caso o mês/ano da Data da Operação, informado no Diário Geral de Arrecadação, seja diferente do mês/ano de referência dos dados.",
  "severidade": "nao_impeditiva",
  "pagina": 584
 },
 {
  "codigo": "CON761",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica a Data do Estorno ou Restituição da Arrecadação",
  "condicao": "Caso o mês/ano da Data do Estorno ou Restituição, informado no Estorno ou Restituição do Diário Geral de Arrecadação, seja diferente do mês/ano de referência dos dados.",
  "severidade": "nao_impeditiva",
  "pagina": 584
 },
 {
  "codigo": "CON762",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica a Data do Lançamento do Crédito Tributário",
  "condicao": "Caso o mês/ano da Data do Lançamento, informado no Lançamento de Créditos Tributários, seja diferente do mês/ano de referência dos dados. Tal condição é válida para os seguintes tipos de operação (tabela 84): 01 - Lançamento Inicial do Crédito Tributário (Não Inscrito em Dívida Ativa) e 05 - Transferência de crédito tributário de um contribuinte para outro.",
  "severidade": "nao_impeditiva",
  "pagina": 584
 },
 {
  "codigo": "CON763",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica a Data da Revisão do Lançamento",
  "condicao": "Caso o mês/ano da Data da Revisão, informado na Revisão de Valor de Lançamento de Créditos Tributários, seja diferente do mês/ano de referência dos dados.",
  "severidade": "nao_impeditiva",
  "pagina": 584
 },
 {
  "codigo": "CON764",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica a Data da Baixa do Lançamento",
  "condicao": "Caso o mês/ano da Data da Baixa, informado na Baixa de Créditos Tributários, seja diferente do mês/ano de referência dos dados.",
  "severidade": "nao_impeditiva",
  "pagina": 584
 },
 {
  "codigo": "CON765",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica a existência de Certidão da Dívida Ativa em Processos Judiciais",
  "condicao": "Caso uma Certidão de Dívida Ativa esteja vinculada a dois processos judiciais. Tal condição aplica-se quando a situação da cobrança da dívida ativa for 01 - Ativo.",
  "severidade": "nao_impeditiva",
  "pagina": 584
 },
 {
  "codigo": "CON767",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica a consistência entre a Inscrição em Dívida e a Baixa do Crédito Tributário",
  "condicao": "Caso a Inscrição em Dívida Ativa (Tipo de Operação 03 - Dívida Ativa) não esteja vinculada a Baixa dos Créditos Tributários (Tipo de Baixa 10 - Inscrição em Dívida Ativa).",
  "severidade": "nao_impeditiva",
  "pagina": 584
 },
 {
  "codigo": "CON769",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica o envio da Certidão de Dívida Ativa",
  "condicao": "Caso o Lançamento do Crédito Tributário vinculado a uma Cobrança de Dívida Ativa do tipo 1 - Protesto Extrajudicial ou 2 - Execução Fiscal não esteja vinculado a uma Certidão de Dívida Ativa (CDA).",
  "severidade": "nao_impeditiva",
  "pagina": 584
 },
 {
  "codigo": "CON770",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica o envio do Tipo de Cobrança de Dívida Ativa",
  "condicao": "Caso não exista Situação do Tipo de Cobrança da Dívida Ativa vinculada à Cobrança da Dívida Ativa.",
  "severidade": "nao_impeditiva",
  "pagina": 584
 },
 {
  "codigo": "CON771",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica a existência de saldo de Crédito Tributário depois da inscrição em Dívida Ativa",
  "condicao": "Caso o Lançamento do Crédito Tributário, depois de inscrito em Dívida Ativa, possua saldo diferente de zero.",
  "severidade": "nao_impeditiva",
  "pagina": 585
 },
 {
  "codigo": "CON772",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica a existência de “Início do prazo prescricional”",
  "condicao": "Caso o Lançamento do Crédito Tributário com o Tipo de Operação igual a 03 - Dívida Ativa não esteja vinculado a um “Início do prazo prescricional”.",
  "severidade": "nao_impeditiva",
  "pagina": 585
 },
 {
  "codigo": "CON773",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica o vínculo do Diário Geral de Arrecadação e da Cobrança da Dívida Ativa",
  "condicao": "Caso o “Diário Geral de Arrecadação” esteja vinculado a uma Cobrança da Dívida Ativa e o campo “Número/Ano do Tipo de Cobrança” não estiver preenchido. Caso o “Diário Geral de Arrecadação” esteja vinculado a uma Cobrança da Dívida Ativa com o Tipo Cobrança igual a “3 - Parcelamento” e o campo “Número da Parcela” não estiver preenchido.",
  "severidade": "nao_impeditiva",
  "pagina": 585
 },
 {
  "codigo": "CON774",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Verifica se existe mais de uma Cobrança da Dívida Ativa com situação Ativa (01 ou 08).",
  "condicao": "Caso existe mais de uma Cobrança da Dívida Ativa do mesmo Tipo Cobrança e com a Situação do Tipo de Cobrança de Dívida Ativa igual a “01 - Ativo” ou “08 - Atualização de dados”.",
  "severidade": "nao_impeditiva",
  "pagina": 585
 },
 {
  "codigo": "CON775",
  "modulo": "Tributário",
  "fase": "Nota Fiscal de Serviço",
  "descricao": "Verifica o envio de Nota Fiscal de Serviço Substituída para Cancelamento Nota Fiscal de Serviço",
  "condicao": "Caso exista Cancelamento Nota Fiscal de Serviço com Tipo do Cancelamento = 10 - Substituição de NFS-e e não exista ao menos uma Nota Fiscal de Serviço Substituída associada.",
  "severidade": "nao_impeditiva",
  "pagina": 585
 },
 {
  "codigo": "CON777",
  "modulo": "Tributário",
  "fase": "Tributário",
  "descricao": "Valida o campo \"Número do Protesto Extrajudicial ou da Execução Fiscal\" para a \"Situação do Tipo de Cobrança de Dívida Ativa\".",
  "condicao": "Caso o \"Número do Protesto Extrajudicial ou da Execução Fiscal\" esteja vazio, ou se o \"Tipo de Cobrança\" for \"2 - Execução Fiscal\" e o número informado for inválido de acordo com as normas do Conselho Nacional de Justiça (CNJ). • Atenção: Esta regra se tornará impeditiva para pacotes com data de ano/mês a partir de 05/2025.",
  "severidade": "nao_impeditiva",
  "pagina": 585
 },
 {
  "codigo": "CON650",
  "modulo": "Ratificação",
  "fase": "Ratificação – Geral",
  "descricao": "Verifica se a Dotação Inicial contabilizada corresponde à informada pelo Controle Interno no módulo de Planejamento Verificação executada na Ratificação Geral, de forma Consolidada, ao final de cada mês.",
  "condicao": "Valor 1: Obter o saldo (débitos menos créditos – tipo de movimento 2) da conta contábil 5.2.2.1.1.01.00 CRÉDITO INICIAL. Valor 2: Obter a dotação inicial da despesa, enviado pelo módulo Planejamento. Valor Final: Se Valor 1 for diferente do Valor 2.",
  "severidade": "impeditiva",
  "pagina": 588
 },
 {
  "codigo": "CON651",
  "modulo": "Ratificação",
  "fase": "Ratificação – Geral",
  "descricao": "Verifica se os Créditos Adicionais contabilizados correspondem ao informado pelo Controle Interno no módulo Planejamento Verificação executada na Ratificação Geral, de forma Consolidada, ao final de cada mês.",
  "condicao": "Valor 1: Obter o saldo (débitos menos créditos – tipo de movimento 2) da conta contábil 5.2.2.1.2.XX.XX DOTAÇÃO ADICIONAL POR TIPO DE CRÉDITO. Valor 2: Obter o total das alterações orçamentárias com tipos 01 – Suplementação, 02 - Crédito Especial, 03 - Crédito Extraordinário, 06 - Incremento por Transposição ou Remanejamento e 07 - Reabertura de Créditos (Tabela 07) enviadas pelo módulo Planejamento. Valor Final: Se Valor 1 for diferente do Valor 2.",
  "severidade": "impeditiva",
  "pagina": 588
 },
 {
  "codigo": "CON652",
  "modulo": "Ratificação",
  "fase": "Ratificação – Geral",
  "descricao": "Verifica se os Cancelamentos e Remanejamentos de Dotações contabilizados correspondem ao informado pelo Controle Interno no módulo Planejamento Verificação executada na Ratificação Geral, de forma Consolidada, ao final de cada mês.",
  "condicao": "Valor 1: Obter o saldo (créditos menos débitos – tipo de movimento 2) da conta contábil 5.2.2.1.9.XX.XX CANCELAMENTO/REMANEJAMENTO DE DOTAÇÃO. Valor 2: Obter o total das alterações orçamentárias com tipos 04 – Anulação e 05 – Redução por Transposição ou Remanejamento (Tabela 07) enviadas pelo módulo Planejamento. Valor Final: Se Valor 1 for diferente do Valor 2.",
  "severidade": "impeditiva",
  "pagina": 588
 },
 {
  "codigo": "CON653",
  "modulo": "Ratificação",
  "fase": "Ratificação – Geral",
  "descricao": "Verifica diferenças na contabilização de Créditos Adicionais e Despesas do FUNDEB Verificação executada na Ratificação Geral, de forma Consolidada, ao final de cada mês. Se verificado saldo líquido disponível do FUNDEB no exercício anterior, efetua o seguinte cálculo no exercício atual:",
  "condicao": "Valor 1: Obter o saldo (débitos menos créditos - tipo de movimento 2) da conta contábil 5.2.2.1.2.XX.XX DOTAÇÃO ADICIONAL POR TIPO DE CRÉDITO com detalhamento de conta corrente igual a 07 - Superávit Financeiro do FUNDEB. Valor 2: Obter o saldo (créditos menos débitos - tipo de movimento 2) das contas contábeis 6.2.2.1.3.03, 6.2.2.1.3.04 e 6.2.2.1.3.07 com detalhamento de conta corrente que contenha Fonte de Recursos igual a 540, 542 ou 543, e Grupo Fonte de Recursos igual a 2 (exercício anterior). Valor Final: Se Valor 1 menor que Valor 2.",
  "severidade": "nao_impeditiva",
  "pagina": 588
 },
 {
  "codigo": "CON673",
  "modulo": "Ratificação",
  "fase": "Ratificação - Execução Orçamentária",
  "descricao": "Verifica a consistência entre o valor empenhado e o valor contratado Verificação executada para cada Contrato que está vinculado aos Empenhos.",
  "condicao": "Valor 1: Obter o valor total empenhado líquido (empenhos brutos menos seus estornos). Valor 2: Obter o valor total contratado com seus respectivos aditivos. Valor Final: Caso o Valor 1 for maior que o Valor 2.",
  "severidade": "nao_impeditiva",
  "pagina": 589
 },
 {
  "codigo": "CON675",
  "modulo": "Ratificação",
  "fase": "Ratificação - Execução Orçamentária",
  "descricao": "Verifica a consistência entre o valor liquidado e o valor da medição do contrato Verificação executada para cada Contrato decorrente de licitação com Tipo do Objeto \"02 - Obras e Serviços de Arquitetura e Engenharia\" que está vinculado ao Empenho.",
  "condicao": "Valor 1: Obter o valor total liquidado (liquidação menos seus estornos) dos empenhos e dos restos a pagar. Valor 2: Obter o valor total da medição dos contratos. Valor Final: Caso o Valor 1 for maior que o Valor 2.",
  "severidade": "nao_impeditiva",
  "pagina": 589
 },
 {
  "codigo": "CON682",
  "modulo": "Ratificação",
  "fase": "Ratificação – Geral",
  "descricao": "Verifica a consistência entre as Transferências Financeiras Recebidas e as Transferências Financeiras Concedidas Verificação executada na Ratificação Geral, de forma Consolidada, ao final de cada mês.",
  "condicao": "Valor 1: Obter o saldo (débitos menos créditos - tipo de movimento 2) da conta contábil 3.5.1.1.2 TRANSFERÊNCIAS CONCEDIDAS PARA A EXECUÇÃO ORÇAMENTÁRIA - INTRA. Valor 2: Obter o saldo (créditos menos débitos - tipo de movimento 2) da conta contábil 4.5.1.1.2 TRANSFERÊNCIAS RECEBIDAS PARA A EXECUÇÃO ORÇAMENTÁRIA - INTRA. Valor Final: Se Valor 1 for diferente do Valor 2. Obs.: Alerta até a remessa de Novembro e Impeditivo para os dados relativos ao mês de Dezembro.",
  "severidade": "impeditiva",
  "pagina": 589
 },
 {
  "codigo": "CON683",
  "modulo": "Ratificação",
  "fase": "Ratificação – Geral",
  "descricao": "Verifica se as Restituição da Receita contabilizadas correspondem ao informado pelo módulo Tributário Aplicável para todas as Unidades Gestoras, exceto Fundos, Associações e Empresas. Verificação executada para cada Natureza de Receita que representa Impostos (NR 1.1.1.X), Taxas (NR 1.1.2) e Contribuições de Melhoria (NR 1.1.3)",
  "condicao": "Valor 1: Obter o movimento (débitos menos créditos, tipo de movimento 02 Movimento Mensal) da conta contábil 6.2.1.3.9.00.00 (-) OUTRAS DEDUÇÕES DA RECEITA REALIZADA, cujo detalhamento de conta corrente comece com o código 92 - Restituições. Valor 2: Obter o total das restituições de receita (Indicativo de Estorno da Receita igual a “N” do Estorno ou Restituição de Receita do Diário Geral de Arrecadação) informado pelo módulo Tributário. Valor Final: Se Valor 1 for diferente de Valor 2. Obs. 1: A validação na Prefeitura é efetuada de forma agrupada para as Unidades Gestoras dos tipos 01 (Prefeitura) e 04 (Fundos). Obs. 2: A validação para as demais Unidades Gestoras é efetuada de forma individualizada.",
  "severidade": "nao_impeditiva",
  "pagina": 589
 },
 {
  "codigo": "CON800",
  "modulo": "Ratificação",
  "fase": "Ratificação – Geral",
  "descricao": "Verifica as regras de ratificação da remessa - Geral Verifica a existência de todas as ratificações dos módulos, além das assinaturas dos balancetes mensais e do envio do pacote de Gestão Fiscal. Verifica se houve a ratificação do mês anterior deste módulo.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 590
 },
 {
  "codigo": "CON801",
  "modulo": "Ratificação",
  "fase": "Ratificação – Planejamento",
  "descricao": "Verifica as regras de ratificação da remessa - Planejamento Verifica a existência dos pacotes da LOA e LDO para a ratificação do mês de janeiro. Verifica se houve a ratificação do mês anterior deste módulo.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 590
 },
 {
  "codigo": "CON802",
  "modulo": "Ratificação",
  "fase": "Ratificação - Execução Orçamentária",
  "descricao": "Verifica as regras de ratificação da remessa - Execução Orçamentária Verifica a existência de ao menos um pacote de dados no mês, impeditivo para a Prefeitura. Verifica se houve a ratificação do mês anterior deste módulo.",
  "condicao": "",
  "severidade": "nao_informada",
  "pagina": 590
 },
 {
  "codigo": "CON803",
  "modulo": "Ratificação",
  "fase": "Ratificação - Atos Jurídicos",
  "descricao": "Verifica as regras de ratificação da remessa - Atos Jurídicos Verifica a existência de ao menos um pacote de dados no mês, impeditivo para a Prefeitura. Verifica se houve a ratificação do mês anterior deste módulo.",
  "condicao": "",
  "severidade": "nao_informada",
  "pagina": 590
 },
 {
  "codigo": "CON804",
  "modulo": "Ratificação",
  "fase": "Ratificação - Atos de Pessoal",
  "descricao": "Verifica as regras de ratificação da remessa - Atos de Pessoal Verifica a existência de ao menos um pacote de dados no mês, impeditivo para a Prefeitura. Exige para todas as Unidades Gestoras a ratificação do módulo da Execução Orçamentária. Verifica se houve a ratificação do mês anterior deste módulo. Depende dos dados Ratificação - Registros Contábeis",
  "condicao": "",
  "severidade": "nao_informada",
  "pagina": 590
 },
 {
  "codigo": "CON805",
  "modulo": "Ratificação",
  "fase": "",
  "descricao": "Verifica as regras de ratificação da remessa - Registros Contábeis Verifica, para todas as Unidades Gestoras, a existência do pacote de dados do mês e exige a ratificação do módulo da Execução Orçamentária. Verifica se houve a ratificação do mês anterior deste módulo. Depende dos dados Ratificação - Tributos",
  "condicao": "",
  "severidade": "nao_informada",
  "pagina": 590
 },
 {
  "codigo": "CON806",
  "modulo": "Ratificação",
  "fase": "",
  "descricao": "Verifica as regras de ratificação da remessa - Tributos Verifica a existência do pacote de dados do mês, impeditivo para a Prefeitura. Verifica se houve a ratificação do mês anterior deste módulo. Depende dos dados Ratificação - Geral",
  "condicao": "",
  "severidade": "nao_informada",
  "pagina": 590
 },
 {
  "codigo": "CON807",
  "modulo": "Ratificação",
  "fase": "",
  "descricao": "Verifica a relação percentual entre os Impostos enviados pelos tributos e os registrados pela contabilidade Aplicável para todas as Unidades Gestoras, exceto Fundos, Consórcios, Associações e Empresas. Verifica se os valores arrecadados dos impostos (natureza de receita 1.1.1.X, exceto 1.1.1.3 - impostos sobre a renda e proventos de qualquer natureza), enviados pelo módulo Tributário, é compatível com os valores arrecadados enviados pelo módulo Registros Contábeis. A compatibilidade mínima esperada para cada um dos meses referentes ao 1º",
  "condicao": "quadrimestre/2025 é de 70%. A compatibilidade mínima esperada para cada um dos meses referentes ao 2º quadrimestre/2025 é de 80%. A compatibilidade mínima esperada para cada um dos meses referentes ao 3º quadrimestre/2025 é de 95%. Obs. 1: A validação na Prefeitura é efetuada de forma agrupada para as Unidades Gestoras dos tipos 01 (Prefeitura) e 04 (Fundos). Obs. 2: A validação para as demais Unidades Gestoras é efetuada de forma individualizada.",
  "severidade": "impeditiva",
  "pagina": 590
 },
 {
  "codigo": "CON808",
  "modulo": "Ratificação",
  "fase": "Ratificação - Geral",
  "descricao": "Verifica a relação percentual entre as Folhas de Pagamento enviadas e os valores registrados pela contabilidade Aplicável para todas as Unidades Gestoras, exceto Fundos, Associações e Empresas. Verifica se os valores das folhas de pagamento, enviados pelo módulo Atos de Pessoal, é compatível com os valores contabilizados, enviados pelo módulo Registros Contábeis. A validação é a que consta na CON700 do módulo Atos de Pessoal. A compatibilidade mínima esperada para cada um dos meses referentes ao 1º quadrimestre/2025 é de 90%. A compatibilidade mínima esperada para cada um dos meses referentes ao 2º quadrimestre/2025 é de 95%. A compatibilidade mínima esperada para cada um dos meses referentes ao 3º quadrimestre/2025 é de 95%. Obs. 1: A validação na Prefeitura é efetuada de forma agrupada para as Unidades Gestoras dos tipos 01 (Prefeitura) e 04 (Fundos), além dos tipos 02 (Autarquias) e 03 (Fundações), estes dois últimos desde que vinculados ao RPPS do município. Obs. 2: A validação para as demais Unidades Gestoras é efetuada de forma individualizada.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 591
 },
 {
  "codigo": "CON809",
  "modulo": "Ratificação",
  "fase": "Ratificação - Geral",
  "descricao": "Verifica a relação percentual entre as Taxas enviadas pelos tributos e as registradas pela contabilidade Aplicável para todas as Unidades Gestoras, exceto Fundos, Consórcios, Associações e Empresas. Verifica se os valores arrecadados das taxas (natureza de receita 1.1.2.X), enviadas pelo módulo Tributário, é compatível com os valores arrecadados enviados pelo módulo Registros Contábeis. A compatibilidade mínima esperada para cada um dos meses referentes ao 1º quadrimestre/2025 é de 50%. A compatibilidade mínima esperada para cada um dos meses referentes ao 2º",
  "condicao": "quadrimestre/2025 é de 70%. A compatibilidade mínima esperada para cada um dos meses referentes ao 3º quadrimestre/2025 é de 90%. Obs. 1: A validação na Prefeitura é efetuada de forma agrupada para as Unidades Gestoras dos tipos 01 (Prefeitura) e 04 (Fundos). Obs. 2: A validação para as demais Unidades Gestoras é efetuada de forma individualizada.",
  "severidade": "impeditiva",
  "pagina": 591
 },
 {
  "codigo": "CON811",
  "modulo": "Ratificação",
  "fase": "Ratificação - Geral",
  "descricao": "Verifica a compatibilidade dos saldos a receber da Dívida Ativa dos Impostos entre os módulos Registros Contábeis e Tributário Aplicável para todas as Unidades Gestoras, exceto Fundos, Consórcios, Associações e Empresas. Verificação do IPTU",
  "condicao": "Valor 1: Obter o saldo contábil da Dívida Ativa do IPTU – Saldo das contas contábeis 1.1.2.5.X.00.00 DÍVIDA ATIVA TRIBUTÁRIA, 1.1.2.9.X.04.00 (-) PERDAS ESTIMADAS EM CRÉDITOS DE DÍVIDA ATIVA TRIBUTÁRIA, 1.2.1.1.X.04.00 DÍVIDA ATIVA TRIBUTÁRIA e 1.2.1.1.X.99.04 (-) AJUSTE DE PERDAS DE DÍVIDA ATIVA TRIBUTÁRIA com detalhamento de conta corrente vinculado às Naturezas de Receita 1.1.1.2.50.0.3, 1.1.1.2.50.0.4, 1.1.1.2.50.0.7 e 1.1.1.2.50.0.8. Valor 2: Obter o saldo tributário da Dívida Ativa do IPTU – Saldo dos lançamentos com Tipo de Operação 03, 04 e 05 (estes dois últimos quando vinculados à Dívida Ativa) e Tipo de Crédito 01 – IPTU e 13 - IPTU DECORRENTES DE LEILÃO. Valor Final: Se Valor 1 for diferente de Valor 2. Verificação do ITBI Valor 1: Obter o saldo contábil da Dívida Ativa do ITBI – Saldo das contas contábeis 1.1.2.5.X.00.00 DÍVIDA ATIVA TRIBUTÁRIA, 1.1.2.9.X.04.00 (-) PERDAS ESTIMADAS EM CRÉDITOS DE DÍVIDA ATIVA TRIBUTÁRIA, 1.2.1.1.X.04.00 DÍVIDA ATIVA TRIBUTÁRIA e 1.2.1.1.X.99.04 (-) AJUSTE DE PERDAS DE DÍVIDA ATIVA TRIBUTÁRIA com detalhamento de conta corrente vinculado às Naturezas de Receita 1.1.1.2.53.0.3, 1.1.1.2.53.0.4, 1.1.1.2.53.0.7 e 1.1.1.2.53.0.8. Valor 2: Obter o saldo tributário da Dívida Ativa do ITBI – Saldo dos lançamentos com Tipo de Operação 03, 04 e 05 (estes dois últimos quando vinculados à Dívida Ativa) e Tipo de Crédito 02 - ITBI (URBANO), 11 - ITBI RURAL e 12 - ITBI SOBREPARTILHA OU ITBI DIREITOS REAIS. Valor Final: Se Valor 1 for diferente de Valor 2. Verificação do ISSQN Valor 1: Obter o saldo contábil da Dívida Ativa do ISSQN – Saldo das contas contábeis 1.1.2.5.X.00.00 DÍVIDA ATIVA TRIBUTÁRIA, 1.1.2.9.X.04.00 (-) PERDAS ESTIMADAS EM CRÉDITOS DE DÍVIDA ATIVA TRIBUTÁRIA, 1.2.1.1.X.04.00 DÍVIDA ATIVA TRIBUTÁRIA e 1.2.1.1.X.99.04 (-) AJUSTE DE PERDAS DE DÍVIDA ATIVA TRIBUTÁRIA com detalhamento de conta corrente vinculado às Naturezas de Receita 1.1.1.4.51.1.3, 1.1.1.4.51.1.4, 1.1.1.4.51.1.7, 1.1.1.4.51.1.8, 1.1.1.4.51.2.3, 1.1.1.4.51.2.4, 1.1.1.4.51.2.7 e 1.1.1.4.51.2.8. Valor 2: Obter o saldo tributário da Dívida Ativa do ISSQN – Saldo dos lançamentos com Tipo de Operação 03, 04 e 05 (estes dois últimos quando vinculados à Dívida Ativa) e Tipo de Crédito 03 – ISS e 14 - ISS (RETIDO). Valor Final: Se Valor 1 for diferente de Valor 2. Obs. 1: A validação na Prefeitura é efetuada de forma agrupada para as Unidades Gestoras dos tipos 01 (Prefeitura) e 04 (Fundos). Obs. 2: A validação para as demais Unidades Gestoras é efetuada de forma individualizada.",
  "severidade": "nao_impeditiva",
  "pagina": 592
 },
 {
  "codigo": "CON812",
  "modulo": "Ratificação",
  "fase": "Ratificação - Geral",
  "descricao": "Verifica a compatibilidade dos saldos a receber dos Impostos entre os módulos Registros Contábeis e Tributário Aplicável para todas as Unidades Gestoras, exceto Fundos, Consórcios, Associações e Empresas. Verificação do IPTU",
  "condicao": "Valor 1: Obter o saldo contábil dos Créditos a Receber do IPTU – Saldo das contas contábeis 1.1.2.1.X.00.00 CRÉDITOS TRIBUTÁRIOS A RECEBER, 1.1.2.9.X.01.00 (-) PERDAS ESTIMADAS EM CRÉDITOS TRIBUTÁRIOS A RECEBER, 1.2.1.1.X.01.00 CRÉDITOS TRIBUTÁRIOS A RECEBER e 1.2.1.1.X.99.01 (-) AJUSTE DE PERDAS DE CRÉDITOS TRIBUTÁRIOS, com detalhamento de conta corrente vinculado às Naturezas de Receita 1.1.1.2.50.0.1, 1.1.1.2.50.0.2, 1.1.1.2.50.0.5 e 1.1.1.2.50.0.6. Valor 2: Obter o saldo tributário dos Créditos a Receber do IPTU – Saldo dos lançamentos com Tipo de Operação 01, 02, 04 e 05 (estes dois últimos quando vinculados aos Créditos a Receber) e Tipo de Crédito 01 – IPTU e 13 - IPTU DECORRENTES DE LEILÃO. Valor Final: Se Valor 1 for diferente de Valor 2. Verificação do ITBI Valor 1: Obter o saldo contábil dos Créditos a Receber do ITBI – Saldo das contas contábeis 1.1.2.1.X.00.00 CRÉDITOS TRIBUTÁRIOS A RECEBER, 1.1.2.9.X.01.00 (-) PERDAS ESTIMADAS EM CRÉDITOS TRIBUTÁRIOS A RECEBER, 1.2.1.1.X.01.00 CRÉDITOS TRIBUTÁRIOS A RECEBER e 1.2.1.1.X.99.01 (-) AJUSTE DE PERDAS DE CRÉDITOS TRIBUTÁRIOS, com detalhamento de conta corrente vinculado às Naturezas de Receita 1.1.1.2.53.0.1, 1.1.1.2.53.0.2, 1.1.1.2.53.0.5 e 1.1.1.2.53.0.6. Valor 2: Obter o saldo tributário dos Créditos a Receber do ITBI – Saldo dos lançamentos com Tipo de Operação 01, 02, 04 e 05 (estes dois últimos quando vinculados aos Créditos a Receber) e Tipo de Crédito 02 - ITBI (URBANO), 11 - ITBI RURAL e 12 - ITBI SOBREPARTILHA OU ITBI DIREITOS REAIS. Valor Final: Se Valor 1 for diferente de Valor 2. Verificação do ISSQN Valor 1: Obter o saldo contábil dos Créditos a Receber do ISSQN – Saldo das contas contábeis 1.1.2.1.X.00.00 CRÉDITOS TRIBUTÁRIOS A RECEBER, 1.1.2.9.X.01.00 (-) PERDAS ESTIMADAS EM CRÉDITOS TRIBUTÁRIOS A RECEBER, 1.2.1.1.X.01.00 CRÉDITOS TRIBUTÁRIOS A RECEBER e 1.2.1.1.X.99.01 (-) AJUSTE DE PERDAS DE CRÉDITOS TRIBUTÁRIOS com detalhamento de conta corrente vinculado às Naturezas de Receita 1.1.1.4.51.1.1, 1.1.1.4.51.1.2, 1.1.1.4.51.1.5, 1.1.1.4.51.1.6, 1.1.1.4.51.2.1, 1.1.1.4.51.2.2, 1.1.1.4.51.2.5 e 1.1.1.4.51.2.6. Valor 2: Obter o saldo tributário dos Créditos a Receber do ISSQN – Saldo dos lançamentos com Tipo de Operação 01, 02, 04 e 05 (estes dois últimos quando vinculados aos Créditos a Receber) e Tipo de Crédito 03 – ISS e 14 - ISS (RETIDO). Valor Final: Se Valor 1 for diferente de Valor 2. Obs. 1: A validação na Prefeitura é efetuada de forma agrupada para as Unidades Gestoras dos tipos 01 (Prefeitura) e 04 (Fundos). Obs. 2: A validação para as demais Unidades Gestoras é efetuada de forma individualizada.",
  "severidade": "nao_impeditiva",
  "pagina": 593
 },
 {
  "codigo": "CON813",
  "modulo": "Ratificação",
  "fase": "Ratificação - Geral",
  "descricao": "Verifica, no mês de dezembro, se houve o preenchimento do quadro de metas do PNE Verifica se houve o preenchimento, pelo Controle Interno, do quadro das Metas do PNE. Regra executada no mês de dezembro de cada exercício.",
  "condicao": "",
  "severidade": "impeditiva",
  "pagina": 594
 }
];
