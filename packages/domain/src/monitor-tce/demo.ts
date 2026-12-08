import { extrairItensDeDeliberacao } from "./extrair";
import { exportarCsv } from "./csv";
import { painel, planoDeAcao } from "./painel";
import type { BaseDeliberacao, Determinacao } from "./tipos";

const TEXTO_TCE_MS = `ACÓRDÃO AC00 - 123/2026
9. Ante o exposto, decide o Tribunal Pleno:
9.1. determinar à Secretaria Municipal de Administração que, no prazo de sessenta (60) dias, contados da ciência desta decisão:
9.1.1. realize o levantamento dos contratos vigentes e atualize o cadastro de fiscais designados;
9.1.2. institua rotina de pesquisa de preços com no mínimo três fontes, conforme o art. 23 da Lei 14.133/2021;
9.2. recomendar ao Município que adote plano anual de contratações alinhado ao orçamento;
9.3. dar ciência à Prefeitura Municipal de que a ausência de justificativa para a escolha do fornecedor poderá ensejar apuração;
9.4. encaminhar cópia desta decisão ao Ministério Público.`;

const TEXTO_TCU = `ACÓRDÃO 4567/2026 - TCU - Plenário
9.1. Determinar à Secretaria Municipal de Saúde que, no prazo de quinze dias úteis, apresente plano de ação para sanar as falhas de controle de estoque de medicamentos;
9.2. Determinar ao Município que, em até cento e oitenta dias, conclua a implantação do sistema de gestão de contratos;
9.3. Alertar a Prefeitura de que a repetição das falhas pode ensejar apuração de responsabilidade;
9.4. Arquivar o processo.`;

const TEXTO_TCE_SC = `ACÓRDÃO 0089/2026
6. O Tribunal Pleno decide:
6.1. Determinar à Controladoria-Geral do Município que, no prazo de trinta e cinco dias, publique no portal da transparência as atas de registro de preços vigentes.
I - Recomendar à Secretaria Municipal de Educação que padronize os termos de referência de merenda escolar.
a) Dar ciência ao Município sobre a necessidade de observar o art. 169 da Lei 14.133/2021.`;

export const deliberacoes: { base: BaseDeliberacao; texto: string }[] = [
  { base: { tribunal: "TCE-MS", processo: "TC/00000/2025", deliberacao: "Acórdão 123/2026", dataCiencia: "2026-10-15" }, texto: TEXTO_TCE_MS },
  { base: { tribunal: "TCU", processo: "000.000/2025-0", deliberacao: "Acórdão 4567/2026", dataCiencia: "2026-11-03" }, texto: TEXTO_TCU },
  { base: { tribunal: "TCE-SC", processo: "REP-00/00000000", deliberacao: "Acórdão 89/2026", dataCiencia: "2026-09-01" }, texto: TEXTO_TCE_SC },
];

const cad = (n: number, p: Partial<Determinacao> & Pick<Determinacao, "tribunal" | "tipo" | "texto" | "status" | "dataCiencia" | "prazoDias">): Determinacao => ({
  id: `demo-${n}`,
  processo: `PROC-${n}`,
  deliberacao: `Acórdão ${100 + n}/2026`,
  evidencias: [],
  ...p,
});

export const cadastradas: Determinacao[] = [
  cad(1, { tribunal: "TCE-MS", tipo: "determinacao", texto: "Designar formalmente fiscais para todos os contratos de obras.", status: "pendente", dataCiencia: "2026-08-01", prazoDias: 60, responsavel: "Secretaria Municipal de Obras" }),
  cad(2, { tribunal: "TCE-MS", tipo: "determinacao", texto: "Publicar os contratos no portal de transparência.", status: "em_andamento", dataCiencia: "2026-11-10", prazoDias: 25, responsavel: "Controladoria-Geral do Município" }),
  cad(3, { tribunal: "TCU", tipo: "determinacao", texto: "Apresentar plano de ação para a prestação de contas de convênio.", status: "pendente", dataCiencia: "2026-11-20", prazoDias: 15, prazoEmDiasUteis: true, responsavel: "Secretaria Municipal de Saúde" }),
  cad(4, { tribunal: "TCE-SC", tipo: "recomendacao", texto: "Padronizar modelos de termo de referência.", status: "pendente", dataCiencia: "2026-10-01", prazoDias: 120, responsavel: "Secretaria Municipal de Administração" }),
  cad(5, { tribunal: "CGU", tipo: "determinacao", texto: "Ressarcir ao fundo o valor apontado na nota técnica, se confirmado.", status: "cumprida", dataCiencia: "2026-06-01", prazoDias: 90, responsavel: "Secretaria Municipal de Educação", evidencias: ["Comprovante de recolhimento (anexo 12)"], dataCumprimento: "2026-08-20" }),
  cad(6, { tribunal: "TCU", tipo: "ciencia", texto: "Ciência quanto à necessidade de justificar a escolha do fornecedor.", status: "pendente", dataCiencia: "2026-11-03", prazoDias: null }),
  cad(7, { tribunal: "OUTRO", tipo: "determinacao", texto: "Item superado por decisão posterior.", status: "nao_aplicavel", dataCiencia: "2026-05-10", prazoDias: 30 }),
  cad(8, { tribunal: "TCE-MS", tipo: "recomendacao", texto: "Adotar plano anual de contratações.", status: "em_andamento", dataCiencia: "2026-10-28", prazoDias: 45 }),
];

export const hoje = "2026-12-02";

const extraidas = deliberacoes.flatMap((d) => extrairItensDeDeliberacao(d.texto, d.base));

export const demo = {
  hoje,
  deliberacoes,
  extraidas,
  cadastradas,
  painel: painel(cadastradas, hoje),
  plano: planoDeAcao(cadastradas, hoje),
  csv: exportarCsv(cadastradas, hoje),
};
