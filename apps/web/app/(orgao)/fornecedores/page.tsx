import Link from "next/link";
import { notFound } from "next/navigation";
import { and, count, eq, sql, sum } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { aditivo, contrato } from "@contratacao/db/schema";
import { fornecedores, hojeISO } from "@contratacao/domain";
import { carregarDesempenhoFornecedores, detalharPenalidades, filtrosFornecedores, recorteContratosFornecedores, SITUACOES_FORNECEDORES as SITUACOES } from "@/lib/fornecedores";
import { getSessao } from "@/lib/sessao";
import { formatarCnpj, formatarData, formatarMoeda } from "@/lib/formatar";
import { Cabecalho, Cartao, Indicador, Selo, Tabela, Vazio } from "@/components/ui";

const ORDENS = {
  nome: "Fornecedor", contratos: "Contratos", valor: "Valor global", imr: "Fator médio do IMR",
  glosas: "Glosas", ocorrencias: "Ocorrências", penalidades: "Total de penalidades", atraso: "Atraso médio",
} as const;
const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const FAIXAS = { baixa: ["sucesso", "Baixa"], moderada: ["alerta", "Moderada"], alta: ["erro", "Alta"] } as const;
const pct = (n: number) => `${n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const reais = (centavos: number) => formatarMoeda(centavos / 100);

function href(caminho: string, p: Record<string, string | undefined>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v) q.set(k, v);
  return q.size ? `${caminho}?${q}` : caminho;
}

export default async function PaginaFornecedores({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sessao = await getSessao();
  if (sessao.papel === "fornecedor") notFound();
  const sp = await searchParams;
  const cnpjSel = typeof sp.cnpj === "string" && /^\d{14}$/.test(sp.cnpj) ? sp.cnpj : undefined;

  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const org = sessao.organizacaoId;
    const anosDb = await db.selectDistinct({ ano: sql<string>`to_char(${contrato.dataAssinatura}, 'YYYY')` })
      .from(contrato).where(eq(contrato.organizacaoId, org));
    const anos = anosDb.map((r) => r.ano).sort().reverse();
    const filtros = filtrosFornecedores({ ...sp, ano: typeof sp.ano === "string" && anos.includes(sp.ano) ? sp.ano : undefined });
    const { ano, situacao, ordem, direcao } = filtros;
    const [{ contratos: filtrados, desempenho, penalidades, ocorrencias }, aditivos] = await Promise.all([
      carregarDesempenhoFornecedores(db, org, filtros, hojeISO()),
      db.select({ contratoId: aditivo.contratoId, tipo: aditivo.tipo, valor: sum(aditivo.valor), quantidade: count() })
        .from(aditivo).innerJoin(contrato, eq(contrato.id, aditivo.contratoId))
        .where(and(recorteContratosFornecedores(org, filtros), eq(aditivo.organizacaoId, org)))
        .groupBy(aditivo.contratoId, aditivo.tipo),
    ]);

    const r = fornecedores.consolidarPorFornecedor(
      filtrados, aditivos.map((a) => ({ ...a, valor: a.valor ?? "0" })), penalidades, ocorrencias,
    );
    const maior = r.fornecedores[0];
    const [tomFaixa, rotuloFaixa] = FAIXAS[r.faixa];
    const referencias = new Map(filtrados.map((c) => [fornecedores.normalizarCnpj(c.fornecedorCnpj), c.id]));
    const referenciaSelecionada = typeof sp.contrato === "string" ? filtrados.find((c) => c.id === sp.contrato) : undefined;
    const documentoSelecionado = cnpjSel ?? (referenciaSelecionada ? fornecedores.normalizarCnpj(referenciaSelecionada.fornecedorCnpj) : undefined);
    const selecionado = r.fornecedores.find((f) => f.cnpj === documentoSelecionado);
    const contratosDoFornecedor = selecionado ? filtrados.filter((c) => fornecedores.normalizarCnpj(c.fornecedorCnpj) === selecionado.cnpj) : [];
    const pagina = (selecao: Record<string, string | undefined> = {}) => href("/fornecedores", { ...filtros, ...selecao });
    const mascarar = fornecedores.mascararCpfNoTexto;
    const chip = (ativo: boolean) => `rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${ativo ? "bg-primario text-white ring-primario" : "bg-white text-texto-suave ring-slate-200 hover:bg-slate-50"}`;

    return (
      <>
        <Cabecalho titulo="Concentração por fornecedor" descricao={fornecedores.AVISO_INDICADOR} />

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <Indicador rotulo="Fornecedores ativos" valor={String(r.fornecedores.length)} detalhe={`${filtrados.length} contrato(s) · ${reais(r.valorTotalCentavos)}`} tom="primario" />
          <Indicador rotulo="Índice de concentração (HHI)" valor={r.indiceHHI.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} detalhe={`Faixa ${rotuloFaixa.toLowerCase()} (escala de 0 a 10.000)`} tom={tomFaixa} />
          <Indicador rotulo="Maior participação" valor={maior ? pct(maior.participacaoPercentual) : "0,0%"} detalhe={maior ? mascarar(maior.nome) : "Sem contratos no filtro"} tom={maior?.alertaConcentracao ? "alerta" : "neutro"} />
        </div>

        <Cartao className="mb-6">
          <form method="get" className="flex flex-wrap items-end gap-4 px-5 py-4">
            <label className="text-xs font-medium text-texto-suave">Ano de assinatura
              <select name="ano" defaultValue={ano ?? ""} className="mt-1 block rounded-lg border border-borda-forte bg-white px-3 py-1.5 text-sm text-texto">
                <option value="">Todos</option>
                {anos.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium text-texto-suave">Situação
              <select name="situacao" defaultValue={situacao ?? ""} className="mt-1 block rounded-lg border border-borda-forte bg-white px-3 py-1.5 text-sm text-texto">
                <option value="">Todas</option>
                {Object.entries(SITUACOES).map(([k, [, rotulo]]) => <option key={k} value={k}>{rotulo}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium text-texto-suave">Ordenar desempenho por
              <select name="ordem" defaultValue={ordem} className="mt-1 block rounded-lg border border-borda-forte bg-white px-3 py-1.5 text-sm text-texto">
                {Object.entries(ORDENS).map(([chave, rotulo]) => <option key={chave} value={chave}>{rotulo}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium text-texto-suave">Direção
              <select name="direcao" defaultValue={direcao} className="mt-1 block rounded-lg border border-borda-forte bg-white px-3 py-1.5 text-sm text-texto">
                <option value="asc">Crescente</option>
                <option value="desc">Decrescente</option>
              </select>
            </label>
            <button className="rounded-lg bg-primario px-4 py-1.5 text-sm font-semibold text-white hover:bg-primario-escuro">Aplicar</button>
            {(ano || situacao) && <Link href="/fornecedores" className={chip(false)}>Limpar filtros</Link>}
          </form>
        </Cartao>

        {r.fornecedores.some((f) => f.alertaConcentracao) && (
          <p role="status" className="mb-6 rounded-card border border-amber-200 bg-alerta-suave px-5 py-3 text-sm text-alerta">
            Atenção: {r.fornecedores.filter((f) => f.alertaConcentracao).map((f) => mascarar(f.nome)).join(", ")} {r.fornecedores.filter((f) => f.alertaConcentracao).length > 1 ? "superam" : "supera"} {fornecedores.LIMITE_ALERTA_PERCENTUAL}% do valor contratado no recorte. Vale conferir se a distribuição foi planejada.
          </p>
        )}

        <Cartao className="mb-6" titulo="Desempenho por fornecedor" acao={
          <a href={href("/api/exportar/fornecedores", filtros)} className="text-sm font-medium text-primario hover:underline">Exportar CSV</a>
        }>
          <p className="px-5 pt-4 text-sm text-texto-suave">{fornecedores.AVISO_DESEMPENHO}</p>
          {desempenho.length === 0 ? (
            <Vazio titulo="Nenhum contrato no recorte" texto="Ajuste os filtros para consultar os indicadores." />
          ) : (
            <>
              <p className="px-5 pb-4 pt-2 text-xs text-texto-suave">O cálculo do IMR usa as apurações de indicadores ativos. A coluna de penalidades inclui os registros não cancelados.</p>
              <Tabela colunas={[
                { rotulo: "Fornecedor" }, { rotulo: "Contratos", alinhar: "direita" },
                { rotulo: "Valor global", alinhar: "direita" }, { rotulo: "Fator médio ponderado do IMR", alinhar: "direita" },
                { rotulo: "Glosas", alinhar: "direita" }, { rotulo: "Ocorrências", alinhar: "direita" },
                { rotulo: "Penalidades por tipo" }, { rotulo: "Atraso médio das obrigações vencidas", alinhar: "direita" },
              ]}>
                {desempenho.map((f) => (
                  <tr key={f.contratoReferencia}>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold">{f.nome}</p>
                      <p className="tabular text-xs text-texto-suave">{formatarCnpj(f.documento)}</p>
                    </td>
                    <td className="tabular px-5 py-3.5 text-right">{f.contratos}</td>
                    <td className="tabular px-5 py-3.5 text-right">{reais(f.valorGlobalCentavos)}</td>
                    <td className="tabular px-5 py-3.5 text-right">{f.fatorImr === null ? "Sem apuração" : `${decimal.format(f.fatorImr * 100)}%`}</td>
                    <td className="tabular px-5 py-3.5 text-right">{reais(f.glosasCentavos)}</td>
                    <td className="tabular px-5 py-3.5 text-right">{f.ocorrencias}</td>
                    <td className="px-5 py-3.5">{detalharPenalidades(f) || "0"}</td>
                    <td className="tabular px-5 py-3.5 text-right">{f.atrasoMedioDias === null ? "Sem vencidas" : `${decimal.format(f.atrasoMedioDias)} dia(s)`}</td>
                  </tr>
                ))}
              </Tabela>
            </>
          )}
        </Cartao>

        <Cartao titulo="Fornecedores por valor contratado">
          {r.fornecedores.length === 0 ? (
            <Vazio titulo="Nenhum contrato no recorte" texto="Ajuste os filtros ou cadastre contratos para ver a distribuição por fornecedor." />
          ) : (
            <Tabela colunas={[{ rotulo: "Fornecedor" }, { rotulo: "Contratos", alinhar: "direita" }, { rotulo: "Valor total", alinhar: "direita" }, { rotulo: "Participação", alinhar: "direita" }, { rotulo: "Aditivos", alinhar: "direita" }, { rotulo: "Acrescido", alinhar: "direita" }, { rotulo: "Penalidades", alinhar: "direita" }, { rotulo: "Ocorrências abertas", alinhar: "direita" }, { rotulo: "Sinais" }]}>
              {r.fornecedores.map((f) => (
                <tr key={referencias.get(f.cnpj)}>
                  <td className="px-5 py-3.5"><Link href={pagina(f.cnpj.length === 14 ? { cnpj: f.cnpj } : { contrato: referencias.get(f.cnpj) })} className="font-semibold text-primario hover:underline">{mascarar(f.nome)}</Link><p className="tabular text-xs text-texto-suave">{formatarCnpj(fornecedores.documentoFornecedor(f.cnpj))}</p></td>
                  <td className="tabular px-5 py-3.5 text-right">{f.contratos}</td>
                  <td className="tabular px-5 py-3.5 text-right font-medium">{reais(f.valorTotalCentavos)}</td>
                  <td className="tabular px-5 py-3.5 text-right">{pct(f.participacaoPercentual)}</td>
                  <td className="tabular px-5 py-3.5 text-right">{f.aditivos}</td>
                  <td className="tabular px-5 py-3.5 text-right">{reais(f.valorAcrescidoCentavos)}</td>
                  <td className="tabular px-5 py-3.5 text-right">{f.penalidades}</td>
                  <td className="tabular px-5 py-3.5 text-right">{f.ocorrenciasAbertas}</td>
                  <td className="px-5 py-3.5"><span className="flex flex-wrap gap-1">
                    {f.alertaConcentracao && <Selo tom="alerta">Acima de {fornecedores.LIMITE_ALERTA_PERCENTUAL}%</Selo>}
                    {f.penalidades > 0 && <Selo tom="erro">Penalidade</Selo>}
                    {f.ocorrenciasAbertas > 0 && <Selo tom="alerta">Ocorrência aberta</Selo>}
                    {!f.alertaConcentracao && f.penalidades === 0 && f.ocorrenciasAbertas === 0 && <Selo tom="sucesso">Sem alertas</Selo>}
                  </span></td>
                </tr>
              ))}
            </Tabela>
          )}
        </Cartao>

        {selecionado && (
          <Cartao className="mt-6" titulo={`Contratos de ${mascarar(selecionado.nome)}`} acao={<Link href={pagina()} className="text-xs font-medium text-primario hover:underline">Fechar</Link>}>
            <Tabela colunas={[{ rotulo: "Número" }, { rotulo: "Objeto" }, { rotulo: "Vigência" }, { rotulo: "Valor global", alinhar: "direita" }, { rotulo: "Situação" }]}>
              {contratosDoFornecedor.map((c) => {
                const [tom, rotulo] = SITUACOES[c.situacao];
                return (
                  <tr key={c.id}>
                    <td className="px-5 py-3.5"><Link href={`/contratos/${c.id}`} className="font-semibold text-primario hover:underline">{mascarar(c.numero)}</Link></td>
                    <td className="px-5 py-3.5">{mascarar(c.objeto)}</td>
                    <td className="tabular px-5 py-3.5 text-texto-suave">{formatarData(c.dataAssinatura)} a {formatarData(c.dataFim)}</td>
                    <td className="tabular px-5 py-3.5 text-right font-medium">{formatarMoeda(c.valorGlobal)}</td>
                    <td className="px-5 py-3.5"><Selo tom={tom}>{rotulo}</Selo></td>
                  </tr>
                );
              })}
            </Tabela>
          </Cartao>
        )}
      </>
    );
  });
}
