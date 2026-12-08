import { type Dfd, type Pendencia, dataValida } from "./tipos";

export function validarDfd(dfd: Dfd): Pendencia[] {
  const p: Pendencia[] = [];
  const add = (campo: string, mensagem: string, bloqueante: boolean, fundamento = "Lei 14.133/2021, art. 18, caput e §1º, I") =>
    p.push({ campo, mensagem, bloqueante, fundamento });
  const vazio = (s: string | undefined) => !s || s.trim() === "";
  if (vazio(dfd.unidadeRequisitante)) add("unidadeRequisitante", "Informe a unidade requisitante.", true);
  if (vazio(dfd.responsavel)) add("responsavel", "Informe o responsável pela demanda.", true);
  if (vazio(dfd.descricaoNecessidade)) add("descricaoNecessidade", "Descreva a necessidade da contratação.", true);
  if (vazio(dfd.justificativa)) add("justificativa", "Apresente a justificativa da necessidade.", true);
  if (dfd.itens.length === 0) add("itens", "Inclua ao menos um item.", true);
  dfd.itens.forEach((it, i) => {
    if (vazio(it.descricao)) add(`itens[${i}].descricao`, "Item sem descrição.", true);
    if (!(it.quantidade > 0)) add(`itens[${i}].quantidade`, "Quantidade deve ser maior que zero.", true);
    if (vazio(it.unidade)) add(`itens[${i}].unidade`, "Item sem unidade de medida.", true);
    if (it.valorUnitarioEstimado === undefined) add(`itens[${i}].valorUnitarioEstimado`, "Valor unitário estimado não informado (será obtido na pesquisa de preços).", false);
  });
  if (!dataValida(dfd.dataPrevista)) add("dataPrevista", "Data prevista ausente ou inválida (use AAAA-MM-DD).", true);
  if (!["alta", "media", "baixa"].includes(dfd.prioridade)) add("prioridade", "Prioridade inválida.", true);
  if (dfd.vinculadoPca && vazio(dfd.itemPcaId)) add("itemPcaId", "DFD declarado como vinculado ao PCA, mas sem item do PCA indicado.", true, "Lei 14.133/2021, art. 18, §1º, II");
  if (!dfd.vinculadoPca) add("vinculadoPca", "Demanda fora do PCA: justificar a ausência de previsão ou providenciar a atualização do plano.", false, "Lei 14.133/2021, art. 18, §1º, II");
  return p;
}
