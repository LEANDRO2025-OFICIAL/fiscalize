import { validarDfd } from "./dfd";
import { type AnalisePrecos, type AnalisePrecosItens, textoPrecosPorItem } from "./precos";
import {
  AVISO_REVISAO, PREENCHER, brl,
  type Dfd, type Documento, type Pendencia, type SecaoDocumento,
} from "./tipos";

export interface InsumosEtp {
  requisitos: string;
  levantamentoMercado: string;
  solucao: string;
  estimativaQuantidades: string;
  parcelamento: string;
  resultados: string;
  providencias: string;
  contratacoesCorrelatas: string;
  impactosAmbientais: string;
  viabilidade: string;
  precos: AnalisePrecos;
  /** Pesquisa de preços por item do DFD; quando informada, prevalece sobre `precos` no inciso VI. */
  precosPorItem: AnalisePrecosItens;
  /** Justificativa de não contemplação (art. 18, §2º), por inciso não obrigatório: { III: "...", XII: "..." }. */
  justificativas: Record<string, string>;
}

const FUND = "Lei 14.133/2021, art. 18, §1º e §2º";
// Identificador interno do sistema não vai para o texto da minuta.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const INCISOS: { id: string; titulo: string }[] = [
  { id: "I", titulo: "Descrição da necessidade da contratação" },
  { id: "II", titulo: "Demonstração da previsão no plano de contratações anual" },
  { id: "III", titulo: "Requisitos da contratação" },
  { id: "IV", titulo: "Estimativas das quantidades" },
  { id: "V", titulo: "Levantamento de mercado" },
  { id: "VI", titulo: "Estimativa do valor da contratação" },
  { id: "VII", titulo: "Descrição da solução como um todo" },
  { id: "VIII", titulo: "Justificativas para o parcelamento ou não da solução" },
  { id: "IX", titulo: "Demonstrativo dos resultados pretendidos" },
  { id: "X", titulo: "Providências a serem adotadas previamente à celebração do contrato" },
  { id: "XI", titulo: "Contratações correlatas e/ou interdependentes" },
  { id: "XII", titulo: "Possíveis impactos ambientais e medidas de tratamento" },
  { id: "XIII", titulo: "Posicionamento conclusivo sobre a adequação da contratação" },
];
export const INCISOS_OBRIGATORIOS_ETP = ["I", "IV", "VI", "VIII", "XIII"];

const ok = (s: string | undefined): s is string => !!s && s.trim() !== "";

function textoPrecos(p: AnalisePrecos | undefined): string | undefined {
  if (!p || p.estimativa === null) return undefined;
  const linhas = [
    `Método: ${p.metodo}. Estimativa unitária de referência: ${brl(p.estimativa)}.`,
    `Média ${brl(p.media ?? 0)}; mediana ${brl(p.mediana ?? 0)}; menor ${brl(p.menor ?? 0)}; maior ${brl(p.maior ?? 0)}; CV ${(p.coeficienteVariacao ?? 0).toFixed(1)}%.`,
    `Cotações consideradas: ${p.consideradas.length}; excluídas: ${p.excluidas.length}.`,
    `Critérios: ${p.criterios}`,
    `Referência: ${p.fundamento}`,
  ];
  p.alertas.forEach((a) => linhas.push(`Alerta: ${a}`));
  return linhas.join("\n");
}

export function gerarEtp(dfd: Dfd, insumos: Partial<InsumosEtp> = {}): Documento {
  const pend: Pendencia[] = validarDfd(dfd).map((x) => ({ ...x, campo: `DFD.${x.campo}` }));
  const quantidades = dfd.itens.length
    ? dfd.itens.map((i) => `- ${i.descricao}: ${i.quantidade} ${i.unidade}`).join("\n")
    : undefined;
  const conteudo: Record<string, string | undefined> = {
    I: ok(dfd.descricaoNecessidade) ? `${dfd.descricaoNecessidade}\n\nJustificativa: ${ok(dfd.justificativa) ? dfd.justificativa : PREENCHER("justificativa")}\nUnidade requisitante: ${dfd.unidadeRequisitante}. Responsável: ${dfd.responsavel}.` : undefined,
    II: dfd.vinculadoPca && ok(dfd.itemPcaId) ? `Contratação prevista no plano de contratações anual${UUID.test(dfd.itemPcaId) ? "" : `, item ${dfd.itemPcaId}`}. Data prevista: ${dfd.dataPrevista}.` : undefined,
    III: insumos.requisitos,
    IV: insumos.estimativaQuantidades ?? quantidades,
    V: insumos.levantamentoMercado,
    VI: textoPrecosPorItem(insumos.precosPorItem) ?? textoPrecos(insumos.precos),
    VII: insumos.solucao,
    VIII: insumos.parcelamento,
    IX: insumos.resultados,
    X: insumos.providencias,
    XI: insumos.contratacoesCorrelatas,
    XII: insumos.impactosAmbientais,
    XIII: insumos.viabilidade,
  };
  const secoes: SecaoDocumento[] = INCISOS.map(({ id, titulo }) => {
    const obrigatoria = INCISOS_OBRIGATORIOS_ETP.includes(id);
    const c = conteudo[id];
    const justificativa = obrigatoria ? undefined : insumos.justificativas?.[id];
    // Art. 18, §2º: inciso não obrigatório pode ficar de fora, desde que a ausência seja justificada.
    if (!ok(c) && ok(justificativa))
      return { id, titulo, texto: `Não contemplado neste estudo. Justificativa: ${justificativa.trim()}`, obrigatoria, pendente: false, justificada: true };
    const pendente = !ok(c);
    if (pendente) {
      pend.push({
        campo: `ETP.${id}`,
        mensagem: obrigatoria
          ? `Seção obrigatória "${titulo}" sem conteúdo.`
          : `Seção "${titulo}" sem conteúdo: preencher ou apresentar justificativa de não contemplação.`,
        bloqueante: obrigatoria,
        fundamento: FUND,
      });
    }
    return { id, titulo, texto: pendente ? PREENCHER(titulo) : (c as string), obrigatoria, pendente };
  });
  const precos = insumos.precosPorItem ?? insumos.precos;
  if (precos) precos.alertas.forEach((a) => pend.push({ campo: "ETP.VI", mensagem: a, bloqueante: false, fundamento: precos.fundamento ?? FUND }));
  return { titulo: UUID.test(dfd.id) ? "Minuta de Estudo Técnico Preliminar" : `Minuta de Estudo Técnico Preliminar, DFD ${dfd.id}`, secoes, pendencias: pend, aviso: AVISO_REVISAO };
}

export interface InsumosTr {
  objeto: string;
  prazoVigencia: string;
  prorrogacao: string;
  solucao: string;
  requisitos: string;
  modeloExecucao: string;
  modeloGestao: string;
  medicaoPagamento: string;
  selecaoFornecedor: string;
  adequacaoOrcamentaria: string;
  precos: AnalisePrecos;
  /** Pesquisa de preços por item do DFD; quando informada, prevalece sobre `precos` na alínea i. */
  precosPorItem: AnalisePrecosItens;
}

const ALINEAS: { id: string; titulo: string }[] = [
  { id: "a", titulo: "Definição do objeto, natureza, quantitativo, prazo do contrato e possibilidade de prorrogação" },
  { id: "b", titulo: "Fundamentação da contratação" },
  { id: "c", titulo: "Descrição da solução como um todo, considerado o ciclo de vida do objeto" },
  { id: "d", titulo: "Requisitos da contratação" },
  { id: "e", titulo: "Modelo de execução do objeto" },
  { id: "f", titulo: "Modelo de gestão do contrato" },
  { id: "g", titulo: "Critérios de medição e de pagamento" },
  { id: "h", titulo: "Forma e critérios de seleção do fornecedor" },
  { id: "i", titulo: "Estimativas do valor da contratação, preços unitários referenciais e memórias de cálculo" },
  { id: "j", titulo: "Adequação orçamentária" },
];

export function gerarTr(etp: Documento, insumos: Partial<InsumosTr> = {}): Documento {
  const sec = (id: string) => {
    const s = etp.secoes.find((x) => x.id === id);
    // Inciso só justificado (art. 18, §2º) não tem conteúdo a herdar: o TR precisa receber o texto.
    return s && !s.pendente && !s.justificada ? s.texto : undefined;
  };
  const objeto = insumos.objeto ?? sec("IV");
  const a = objeto
    ? `${objeto}\n\nPrazo de vigência: ${insumos.prazoVigencia ?? PREENCHER("prazo do contrato")}.\nProrrogação: ${insumos.prorrogacao ?? PREENCHER("possibilidade de prorrogação (arts. 106 e 107)")}.`
    : undefined;
  const conteudo: Record<string, string | undefined> = {
    a,
    b: sec("I") ? `Conforme Estudo Técnico Preliminar.\n\n${sec("I")}` : undefined,
    c: insumos.solucao ?? sec("VII"),
    d: insumos.requisitos ?? sec("III"),
    e: insumos.modeloExecucao,
    f: insumos.modeloGestao,
    g: insumos.medicaoPagamento,
    h: insumos.selecaoFornecedor,
    i: textoPrecosPorItem(insumos.precosPorItem) ?? textoPrecos(insumos.precos) ?? sec("VI"),
    j: insumos.adequacaoOrcamentaria,
  };
  const pend: Pendencia[] = [];
  const secoes: SecaoDocumento[] = ALINEAS.map(({ id, titulo }) => {
    const c = conteudo[id];
    const pendente = !ok(c);
    if (pendente) pend.push({ campo: `TR.${id}`, mensagem: `Alínea ${id}) "${titulo}" sem conteúdo.`, bloqueante: true, fundamento: "Lei 14.133/2021, art. 6º, XXIII" });
    return { id, titulo, texto: pendente ? PREENCHER(titulo) : (c as string), obrigatoria: true, pendente };
  });
  etp.pendencias.filter((p) => p.bloqueante).forEach((p) => pend.push({ ...p, campo: `ETP→${p.campo}`, mensagem: `Pendência bloqueante herdada do ETP: ${p.mensagem}` }));
  return { titulo: "Minuta de Termo de Referência", secoes, pendencias: pend, aviso: AVISO_REVISAO };
}

export function documentoParaMarkdown(doc: Documento): string {
  const out = [`# ${doc.titulo}`, "", `> ${doc.aviso}`, ""];
  for (const s of doc.secoes) {
    out.push(`## ${s.id}. ${s.titulo}${s.obrigatoria ? " (obrigatória)" : ""}`, "", s.texto, "");
  }
  if (doc.pendencias.length) {
    out.push("## Pendências", "");
    for (const p of doc.pendencias)
      out.push(`- ${p.bloqueante ? "**[BLOQUEANTE]** " : ""}${p.campo}: ${p.mensagem}${p.fundamento ? ` (${p.fundamento})` : ""}`);
    out.push("");
  }
  if (doc.assinaturas?.length) {
    out.push("## Assinaturas", "", doc.assinaturas.join("\n\n"), "");
  }
  return out.join("\n");
}
