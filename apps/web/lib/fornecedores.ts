import { and, asc, count, eq, gte, lte, ne, sql, sum } from "drizzle-orm";
import type { Tx } from "@contratacao/db/client";
import { contrato, contratoIndicador, medicao, medicaoIndicador, obrigacao, ocorrencia, penalidade } from "@contratacao/db/schema";
import { fornecedores } from "@contratacao/domain";

export const SITUACOES_FORNECEDORES = {
  vigente: ["sucesso", "Vigente"],
  suspenso: ["alerta", "Suspenso"],
  encerrado: ["neutro", "Encerrado"],
} as const;
type Situacao = keyof typeof SITUACOES_FORNECEDORES;

const ordens = {
  nome: (f: fornecedores.DesempenhoFornecedor) => f.nome,
  contratos: (f: fornecedores.DesempenhoFornecedor) => f.contratos,
  valor: (f: fornecedores.DesempenhoFornecedor) => f.valorGlobalCentavos,
  imr: (f: fornecedores.DesempenhoFornecedor) => f.fatorImr,
  glosas: (f: fornecedores.DesempenhoFornecedor) => f.glosasCentavos,
  ocorrencias: (f: fornecedores.DesempenhoFornecedor) => f.ocorrencias,
  penalidades: (f: fornecedores.DesempenhoFornecedor) => f.penalidadesPorTipo.reduce((total, p) => total + p.quantidade, 0),
  atraso: (f: fornecedores.DesempenhoFornecedor) => f.atrasoMedioDias,
};
type Ordem = keyof typeof ordens;

export function filtrosFornecedores(entrada: { ano?: unknown; situacao?: unknown; ordem?: unknown; direcao?: unknown }) {
  const { ano, situacao, ordem, direcao } = entrada;
  return {
    ano: typeof ano === "string" && /^[1-9]\d{3}$/.test(ano) ? ano : undefined,
    situacao: typeof situacao === "string" && Object.hasOwn(SITUACOES_FORNECEDORES, situacao) ? situacao as Situacao : undefined,
    ordem: typeof ordem === "string" && Object.hasOwn(ordens, ordem) ? ordem as Ordem : "nome" as const,
    direcao: direcao === "desc" ? "desc" as const : "asc" as const,
  };
}

type Filtros = ReturnType<typeof filtrosFornecedores>;

export function ordenarDesempenho(lista: fornecedores.DesempenhoFornecedor[], { ordem, direcao }: Filtros) {
  const valor = ordens[ordem];
  return [...lista].sort((a, b) => {
    const x = valor(a);
    const y = valor(b);
    if (x === null) return y === null ? 0 : 1;
    if (y === null) return -1;
    const comparacao = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "pt-BR");
    return comparacao * (direcao === "desc" ? -1 : 1) || a.nome.localeCompare(b.nome, "pt-BR");
  });
}

export function detalharPenalidades(f: fornecedores.DesempenhoFornecedor): string {
  return f.penalidadesPorTipo.map(({ tipo, quantidade }) => `${tipo}: ${quantidade}`).join(" | ");
}

export function recorteContratosFornecedores(org: string, { ano, situacao }: Filtros) {
  return and(
    eq(contrato.organizacaoId, org),
    ano ? gte(contrato.dataAssinatura, `${ano}-01-01`) : undefined,
    ano ? lte(contrato.dataAssinatura, `${ano}-12-31`) : undefined,
    situacao ? eq(contrato.situacao, situacao) : undefined,
  );
}

/** As tabelas filhas são agregadas separadamente para evitar multiplicar seus totais. */
export async function carregarDesempenhoFornecedores(db: Tx, org: string, filtros: Filtros, hoje: string) {
  const recorte = recorteContratosFornecedores(org, filtros);
  const prazo = sql`coalesce(${obrigacao.dataLimite}, (${obrigacao.criadoEm} at time zone 'UTC')::date + ${obrigacao.prazoDias})`;

  const [contratos, medicoes, apuracoes, ocorrencias, penalidades, atrasos] = await Promise.all([
    db.select({
      id: contrato.id, numero: contrato.numero, objeto: contrato.objeto, fornecedorNome: contrato.fornecedorNome,
      fornecedorCnpj: contrato.fornecedorCnpj, valorGlobal: contrato.valorGlobal, situacao: contrato.situacao,
      dataAssinatura: contrato.dataAssinatura, dataFim: contrato.dataFim,
    }).from(contrato).where(recorte).orderBy(asc(contrato.id)),
    db.select({ contratoId: medicao.contratoId, valorGlosa: sum(medicao.valorGlosa) })
      .from(medicao).innerJoin(contrato, eq(contrato.id, medicao.contratoId))
      .where(and(recorte, eq(medicao.organizacaoId, org))).groupBy(medicao.contratoId),
    db.select({
      contratoId: medicao.contratoId, peso: contratoIndicador.peso, faixas: contratoIndicador.faixas,
      percentualAtendido: medicaoIndicador.percentualAtendido, quantidade: count(),
    }).from(medicaoIndicador)
      .innerJoin(medicao, eq(medicao.id, medicaoIndicador.medicaoId))
      .innerJoin(contrato, eq(contrato.id, medicao.contratoId))
      .innerJoin(contratoIndicador, and(
        eq(contratoIndicador.id, medicaoIndicador.indicadorId), eq(contratoIndicador.contratoId, contrato.id),
      )).where(and(recorte, eq(medicaoIndicador.organizacaoId, org), eq(medicao.organizacaoId, org),
        eq(contratoIndicador.organizacaoId, org), eq(contratoIndicador.ativo, true)))
      .groupBy(medicao.contratoId, contratoIndicador.peso, contratoIndicador.faixas, medicaoIndicador.percentualAtendido),
    db.select({ contratoId: ocorrencia.contratoId, status: ocorrencia.status, quantidade: count() })
      .from(ocorrencia).innerJoin(contrato, eq(contrato.id, ocorrencia.contratoId))
      .where(and(recorte, eq(ocorrencia.organizacaoId, org))).groupBy(ocorrencia.contratoId, ocorrencia.status),
    db.select({ contratoId: penalidade.contratoId, tipo: penalidade.tipo, quantidade: count() })
      .from(penalidade).innerJoin(contrato, eq(contrato.id, penalidade.contratoId))
      .where(and(recorte, eq(penalidade.organizacaoId, org), ne(penalidade.situacao, "cancelada")))
      .groupBy(penalidade.contratoId, penalidade.tipo),
    db.select({
      contratoId: obrigacao.contratoId, quantidade: count(),
      dias: sum(sql`${hoje}::date - ${prazo}`).mapWith(Number),
    }).from(obrigacao).innerJoin(contrato, eq(contrato.id, obrigacao.contratoId))
      .where(and(recorte, eq(obrigacao.organizacaoId, org), sql`${prazo} < ${hoje}::date`)).groupBy(obrigacao.contratoId),
  ]);

  const desempenho = fornecedores.desempenhoFornecedor({
    contratos, apuracoes, ocorrencias, penalidades,
    medicoes: medicoes.map((m) => ({ ...m, valorGlosa: m.valorGlosa ?? "0" })),
    atrasos: atrasos.map((a) => ({ ...a, dias: a.dias ?? 0 })),
  });
  return { contratos, ocorrencias, penalidades, desempenho: ordenarDesempenho(desempenho, filtros) };
}
