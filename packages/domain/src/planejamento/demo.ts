import type { Cotacao } from "./precos";
import type { Dfd, ItemPca } from "./tipos";

const pca: ItemPca[] = [
  { id: "PCA-001", descricao: "Gêneros alimentícios para merenda escolar", catalogo: "CATMAT 0000", quantidade: 12000, unidade: "kg", valorEstimado: 480000, unidadeRequisitante: "Secretaria de Educação", dataPrevista: "2026-11-10", prioridade: "alta" },
  { id: "PCA-002", descricao: "Combustível (diesel S10 e gasolina) para frota", quantidade: 90000, unidade: "litro", valorEstimado: 540000, unidadeRequisitante: "Secretaria de Administração", dataPrevista: "2027-01-15", prioridade: "alta" },
  { id: "PCA-003", descricao: "Medicamentos da atenção básica", quantidade: 150, unidade: "item", valorEstimado: 720000, unidadeRequisitante: "Secretaria de Saúde", dataPrevista: "2027-01-25", prioridade: "alta", processoIniciado: true, dataInicioProcesso: "2026-10-05" },
  { id: "PCA-004", descricao: "Manutenção predial das unidades escolares", quantidade: 1, unidade: "serviço", valorEstimado: 260000, unidadeRequisitante: "Secretaria de Obras", dataPrevista: "2027-06-30", prioridade: "media" },
  { id: "PCA-005", descricao: "Equipamentos de tecnologia da informação", quantidade: 80, unidade: "unidade", valorEstimado: 310000, unidadeRequisitante: "Secretaria de Administração", dataPrevista: "2027-03-01", prioridade: "media" },
  { id: "PCA-006", descricao: "Transporte escolar rural", quantidade: 200, unidade: "dia letivo", valorEstimado: 850000, unidadeRequisitante: "Secretaria de Educação", dataPrevista: "2026-09-01", prioridade: "alta" },
];

const dfd: Dfd = {
  id: "DFD-2026-014",
  itemPcaId: "PCA-005",
  unidadeRequisitante: "Secretaria de Administração",
  responsavel: "Responsável da unidade (fictício)",
  descricaoNecessidade: "Renovação do parque de computadores das unidades administrativas, com equipamentos em fim de vida útil.",
  justificativa: "Equipamentos atuais sem suporte, com falhas recorrentes que prejudicam o atendimento ao cidadão.",
  itens: [
    { descricao: "Microcomputador desktop corporativo", quantidade: 60, unidade: "unidade", valorUnitarioEstimado: 3800 },
    { descricao: "Monitor 21,5 polegadas", quantidade: 60, unidade: "unidade", valorUnitarioEstimado: 780 },
    { descricao: "Notebook corporativo", quantidade: 20, unidade: "unidade" },
  ],
  dataPrevista: "2027-03-01",
  prioridade: "media",
  vinculadoPca: true,
};

const cotacoes: Cotacao[] = [
  { fonte: "Painel de Preços (consulta fictícia)", tipo: "painel_precos", valor: 3800, data: "2026-11-05" },
  { fonte: "Contratação similar — município vizinho (fictício)", tipo: "contratacao_similar", valor: 3950, data: "2026-08-20" },
  { fonte: "Fornecedor A (00.000.000/0001-00)", tipo: "fornecedor", valor: 3700, data: "2026-11-12" },
  { fonte: "Fornecedor B (00.000.000/0002-00)", tipo: "fornecedor", valor: 7900, data: "2026-11-12" },
  { fonte: "Fornecedor C (00.000.000/0003-00)", tipo: "fornecedor", valor: 3600, data: "2025-06-10" },
];

export const demo = { hoje: "2026-12-02", pca, dfd, cotacoes };
