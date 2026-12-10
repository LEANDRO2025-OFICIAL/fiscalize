import { and, eq } from "drizzle-orm";
import { db } from "../client";
import { registrarEvento } from "../auditoria";
import {
  cotacoesPreco, exercicios, itensPlano, licitacao, planosContratacao, processosPreparatorios, recomendacoesControle,
  type DfdPreparatorio,
} from "../schema";

// Ciclo de demonstração (fictício): PCA com matriz de risco → fase preparatória com DFD e cotações →
// licitação aberta → determinações de controle. Nenhum nome de órgão, processo ou pessoa real.
// Idempotente: se o exercício de demonstração já existe, não duplica nada.

export const ANO_DEMO = 2027;

type Fatores = { criticidade: number; dependencia: number; historico: number; folga: number };

/** Mesma fórmula de @contratacao/domain (planejamento/risco.ts); o pacote db não depende do domínio. */
export function classificar(f: Fatores) {
  const score = Math.round((f.criticidade * f.dependencia * f.historico) / (Math.max(f.folga, 0.1) * 5) * 100) / 100;
  return { score, classe: score >= 3 ? ("alto" as const) : score >= 1.5 ? ("medio" as const) : ("baixo" as const) };
}

export const ITENS_PCA_DEMO: Array<{ objeto: string; categoria: string; quantidade: number; valor: number; unidade: string; prazo: string; dotacao: string; fatores: Fatores }> = [
  { objeto: "Equipamentos de tecnologia da informação para as unidades administrativas", categoria: "bens", quantidade: 80, valor: 310000, unidade: "Secretaria de Administração", prazo: "2027-03-01", dotacao: "Ficha 0101 (exemplo)", fatores: { criticidade: 3, dependencia: 3, historico: 2, folga: 4 } },
  { objeto: "Transporte escolar rural", categoria: "servico", quantidade: 200, valor: 850000, unidade: "Secretaria de Educação", prazo: "2027-02-01", dotacao: "Ficha 0202 (exemplo)", fatores: { criticidade: 4, dependencia: 5, historico: 3, folga: 2 } },
  { objeto: "Combustível (diesel S10 e gasolina) para a frota", categoria: "bens", quantidade: 90000, valor: 540000, unidade: "Secretaria de Administração", prazo: "2027-01-15", dotacao: "Ficha 0103 (exemplo)", fatores: { criticidade: 4, dependencia: 4, historico: 2, folga: 3 } },
  { objeto: "Medicamentos da atenção básica", categoria: "bens", quantidade: 150, valor: 720000, unidade: "Secretaria de Saúde", prazo: "2027-01-25", dotacao: "Ficha 0301 (exemplo)", fatores: { criticidade: 4, dependencia: 5, historico: 3, folga: 3 } },
  { objeto: "Manutenção predial das unidades escolares", categoria: "engenharia", quantidade: 1, valor: 260000, unidade: "Secretaria de Obras", prazo: "2027-06-30", dotacao: "Ficha 0401 (exemplo)", fatores: { criticidade: 3, dependencia: 2, historico: 2, folga: 5 } },
];

export const DFD_DEMO: DfdPreparatorio = {
  unidadeRequisitante: "Secretaria de Administração",
  responsavel: "Responsável da unidade (fictício)",
  descricaoNecessidade: "Renovação do parque de computadores das unidades administrativas, com equipamentos em fim de vida útil.",
  justificativa: "Equipamentos atuais sem suporte do fabricante, com falhas recorrentes que atrasam o atendimento ao cidadão.",
  itens: [
    { descricao: "Microcomputador desktop corporativo", quantidade: 60, unidade: "unidade", valorUnitarioEstimado: 3800 },
    { descricao: "Monitor 21,5 polegadas", quantidade: 60, unidade: "unidade", valorUnitarioEstimado: 780 },
    { descricao: "Notebook corporativo", quantidade: 20, unidade: "unidade" },
  ],
  dataPrevista: "2027-03-01",
  prioridade: "media",
};

// Cotações por item do DFD (índice 0, 1, 2). Inclui de propósito uma cotação discrepante e uma vencida,
// para a análise mostrar o descarte com motivo.
export const COTACOES_DEMO: Array<{ item: number; fonte: string; tipo: "painel_precos" | "contratacao_similar" | "fornecedor"; valor: number; data: string }> = [
  { item: 0, fonte: "Painel de Preços (consulta fictícia)", tipo: "painel_precos", valor: 3800, data: "2026-11-05" },
  { item: 0, fonte: "Contratação similar de outro ente (fictícia)", tipo: "contratacao_similar", valor: 3950, data: "2026-09-20" },
  { item: 0, fonte: "Fornecedor A (CNPJ fictício 00.000.000/0001-00)", tipo: "fornecedor", valor: 3700, data: "2026-11-12" },
  { item: 0, fonte: "Fornecedor B (CNPJ fictício 00.000.000/0002-00)", tipo: "fornecedor", valor: 7900, data: "2026-11-12" },
  { item: 0, fonte: "Fornecedor C (CNPJ fictício 00.000.000/0003-00)", tipo: "fornecedor", valor: 3600, data: "2025-06-10" },
  { item: 1, fonte: "Painel de Preços (consulta fictícia)", tipo: "painel_precos", valor: 780, data: "2026-11-05" },
  { item: 1, fonte: "Fornecedor A (CNPJ fictício 00.000.000/0001-00)", tipo: "fornecedor", valor: 820, data: "2026-11-12" },
  { item: 1, fonte: "Contratação similar de outro ente (fictícia)", tipo: "contratacao_similar", valor: 760, data: "2026-10-02" },
  { item: 2, fonte: "Painel de Preços (consulta fictícia)", tipo: "painel_precos", valor: 5200, data: "2026-11-05" },
  { item: 2, fonte: "Fornecedor B (CNPJ fictício 00.000.000/0002-00)", tipo: "fornecedor", valor: 5450, data: "2026-11-12" },
  { item: 2, fonte: "Contratação similar de outro ente (fictícia)", tipo: "contratacao_similar", valor: 5100, data: "2026-09-28" },
];

// Determinações de controle fictícias: números marcados como exemplo para nunca parecerem reais.
export const DETERMINACOES_DEMO: Array<{ origem: "TCU" | "TCE" | "CGU" | "auditoria_interna"; numero: string; tema: string; determinacao: string; prazo: string; situacao: "aberta" | "em_tratativa" | "atendida"; reincidencia?: boolean }> = [
  { origem: "TCE", numero: "EXEMPLO-001/2026", tema: "Pesquisa de preços", determinacao: "Ampliar a pesquisa de preços com fontes públicas e registrar o critério de descarte de valores discrepantes nos processos de aquisição (texto fictício de demonstração).", prazo: "2026-11-30", situacao: "aberta" },
  { origem: "auditoria_interna", numero: "EXEMPLO-002/2026", tema: "Fiscalização de contratos", determinacao: "Designar fiscal e gestor por portaria antes do início da execução e manter relatório mensal de fiscalização anexado ao contrato (texto fictício de demonstração).", prazo: "2027-02-15", situacao: "em_tratativa" },
  { origem: "TCU", numero: "EXEMPLO-003/2026", tema: "Planejamento", determinacao: "Vincular cada contratação ao plano de contratações anual e justificar as contratações não previstas (texto fictício de demonstração).", prazo: "2027-04-30", situacao: "aberta", reincidencia: true },
  { origem: "CGU", numero: "EXEMPLO-004/2025", tema: "Transparência", determinacao: "Publicar no portal os contratos e aditivos no prazo legal (texto fictício de demonstração).", prazo: "2026-06-30", situacao: "atendida" },
];

export async function semearCiclo(org: string, ids: Record<string, string>) {
  const admin = ids["admin@exemplo.gov.br"]!;
  const controle = ids["controle@exemplo.gov.br"] ?? admin;

  const [existe] = await db.select({ id: exercicios.id }).from(exercicios)
    .where(and(eq(exercicios.orgaoId, org), eq(exercicios.ano, ANO_DEMO))).limit(1);
  if (existe) { console.log("ciclo de demonstração já existe:", ANO_DEMO); return; }

  await db.transaction(async (tx) => {
    const [ex] = await tx.insert(exercicios).values({ orgaoId: org, ano: ANO_DEMO }).returning();
    const [plano] = await tx.insert(planosContratacao).values({ orgaoId: org, exercicioId: ex!.id, origem: "manual", status: "classificado" }).returning();
    const agora = new Date();
    const itens = await tx.insert(itensPlano).values(ITENS_PCA_DEMO.map((i) => ({
      orgaoId: org, planoId: plano!.id, objeto: i.objeto, categoria: i.categoria, quantidade: String(i.quantidade), valorEstimado: i.valor.toFixed(2),
      unidadeResponsavel: i.unidade, prazo: i.prazo, dotacao: i.dotacao, classeRisco: classificar(i.fatores).classe, fatoresRisco: i.fatores,
      dataCalculo: agora, responsavelId: admin,
    }))).returning();
    await registrarEvento({ organizacaoId: org, tipo: "criacao", entidade: "plano_contratacao", entidadeId: plano!.id, atorId: admin, payload: { ano: ANO_DEMO, itens: itens.length, demonstracao: true } }, tx);

    // Fase preparatória do 1º item: DFD salvo e cotações registradas. A análise de preços e as minutas
    // de ETP e TR ficam para o usuário gerar na tela, que é o ponto alto da demonstração.
    const [proc] = await tx.insert(processosPreparatorios).values({
      orgaoId: org, itemPlanoId: itens[0]!.id, objeto: ITENS_PCA_DEMO[0]!.objeto, dfd: DFD_DEMO, dfdSalvoEm: agora, criadoPorId: admin, revisao: 1,
    }).returning();
    await tx.insert(cotacoesPreco).values(COTACOES_DEMO.map((c) => ({
      orgaoId: org, processoId: proc!.id, itemIndice: c.item, fonte: c.fonte, tipo: c.tipo, valor: c.valor.toFixed(2), data: c.data, registradoPorId: admin,
    })));
    await registrarEvento({ organizacaoId: org, tipo: "criacao", entidade: "processo_preparatorio", entidadeId: proc!.id, atorId: admin, payload: { objeto: ITENS_PCA_DEMO[0]!.objeto, cotacoes: COTACOES_DEMO.length, demonstracao: true } }, tx);

    // Licitação aberta do 3º item (combustível), sem vínculo: o usuário pode vinculá-la pela fase preparatória.
    const [lic] = await tx.insert(licitacao).values({
      organizacaoId: org, numero: "PREGÃO EXEMPLO 001/2027", objeto: ITENS_PCA_DEMO[2]!.objeto, modalidade: "pregao", situacao: "aberta",
      criterio: "menor_preco", valorEstimado: ITENS_PCA_DEMO[2]!.valor.toFixed(2), dataAbertura: "2027-01-20", dataEncerramento: "2027-02-05",
      edital: "Edital de demonstração (fictício).", criadoPorId: admin,
    }).returning();
    await registrarEvento({ organizacaoId: org, tipo: "criacao", entidade: "licitacao", entidadeId: lic!.id, atorId: admin, payload: { numero: lic!.numero, demonstracao: true } }, tx);

    for (const d of DETERMINACOES_DEMO) {
      const [rec] = await tx.insert(recomendacoesControle).values({
        orgaoId: org, origem: d.origem, numero: d.numero, tema: d.tema, determinacao: d.determinacao, responsavelId: controle,
        prazo: d.prazo, situacao: d.situacao, reincidencia: d.reincidencia ?? false,
      }).returning();
      await registrarEvento({ organizacaoId: org, tipo: "criacao", entidade: "recomendacao_controle", entidadeId: rec!.id, atorId: controle, payload: { numero: d.numero, demonstracao: true } }, tx);
    }
  });
  console.log("ciclo de demonstração populado:", ANO_DEMO);
}
