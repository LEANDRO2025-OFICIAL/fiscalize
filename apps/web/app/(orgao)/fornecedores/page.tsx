import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { aditivo, contrato, ocorrencia, penalidade } from "@contratacao/db/schema";
import { fornecedores } from "@contratacao/domain";
import { getSessao } from "@/lib/sessao";
import { formatarCnpj, formatarData, formatarMoeda } from "@/lib/formatar";
import { Cabecalho, Cartao, Indicador, Selo, Tabela, Vazio } from "@/components/ui";

const SITUACOES = { vigente: ["sucesso", "Vigente"], suspenso: ["alerta", "Suspenso"], encerrado: ["neutro", "Encerrado"] } as const;
type Situacao = keyof typeof SITUACOES;
const FAIXAS = { baixa: ["sucesso", "Baixa"], moderada: ["alerta", "Moderada"], alta: ["erro", "Alta"] } as const;
const pct = (n: number) => `${n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const reais = (centavos: number) => formatarMoeda(centavos / 100);

function href(p: { ano?: string | undefined; situacao?: string | undefined; cnpj?: string | undefined }) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `/fornecedores?${s}` : "/fornecedores";
}

export default async function PaginaFornecedores({ searchParams }: { searchParams: Promise<{ ano?: string; situacao?: string; cnpj?: string }> }) {
  const sessao = await getSessao();
  if (sessao.papel === "fornecedor") notFound();
  const sp = await searchParams;
  const situacao = Object.keys(SITUACOES).includes(sp.situacao ?? "") ? (sp.situacao as Situacao) : undefined;
  const cnpjSel = fornecedores.normalizarCnpj(sp.cnpj ?? "");

  return comOrganizacao(sessao.organizacaoId, async (db) => {
    const org = sessao.organizacaoId;
    const todos = await db
      .select({ id: contrato.id, numero: contrato.numero, objeto: contrato.objeto, fornecedorNome: contrato.fornecedorNome, fornecedorCnpj: contrato.fornecedorCnpj, valorGlobal: contrato.valorGlobal, situacao: contrato.situacao, dataAssinatura: contrato.dataAssinatura, dataFim: contrato.dataFim })
      .from(contrato)
      .where(eq(contrato.organizacaoId, org));
    const anos = [...new Set(todos.map((c) => c.dataAssinatura.slice(0, 4)))].sort().reverse();
    const ano = anos.includes(sp.ano ?? "") ? sp.ano : undefined;
    const filtrados = todos.filter((c) => (!ano || c.dataAssinatura.startsWith(ano)) && (!situacao || c.situacao === situacao));
    const ids = filtrados.map((c) => c.id);

    const [ads, pens, ocs] = ids.length
      ? await Promise.all([
          db.select({ contratoId: aditivo.contratoId, tipo: aditivo.tipo, valor: aditivo.valor }).from(aditivo).where(and(eq(aditivo.organizacaoId, org), inArray(aditivo.contratoId, ids))),
          db.select({ contratoId: penalidade.contratoId, situacao: penalidade.situacao }).from(penalidade).where(and(eq(penalidade.organizacaoId, org), inArray(penalidade.contratoId, ids))),
          db.select({ contratoId: ocorrencia.contratoId, status: ocorrencia.status }).from(ocorrencia).where(and(eq(ocorrencia.organizacaoId, org), inArray(ocorrencia.contratoId, ids))),
        ])
      : [[], [], []];

    const r = fornecedores.consolidarPorFornecedor(filtrados, ads, pens, ocs);
    const maior = r.fornecedores[0];
    const [tomFaixa, rotuloFaixa] = FAIXAS[r.faixa];
    const selecionado = cnpjSel ? r.fornecedores.find((f) => f.cnpj === cnpjSel) : undefined;
    const contratosDoFornecedor = selecionado ? filtrados.filter((c) => fornecedores.normalizarCnpj(c.fornecedorCnpj) === selecionado.cnpj) : [];
    const chip = (ativo: boolean) => `rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${ativo ? "bg-primario text-white ring-primario" : "bg-white text-texto-suave ring-slate-200 hover:bg-slate-50"}`;

    return (
      <>
        <Cabecalho titulo="Concentração por fornecedor" descricao={fornecedores.AVISO_INDICADOR} />

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <Indicador rotulo="Fornecedores ativos" valor={String(r.fornecedores.length)} detalhe={`${filtrados.length} contrato(s) · ${reais(r.valorTotalCentavos)}`} tom="primario" />
          <Indicador rotulo="Índice de concentração (HHI)" valor={r.indiceHHI.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} detalhe={`Faixa ${rotuloFaixa.toLowerCase()} (escala de 0 a 10.000)`} tom={tomFaixa} />
          <Indicador rotulo="Maior participação" valor={maior ? pct(maior.participacaoPercentual) : "0,0%"} detalhe={maior ? maior.nome : "Sem contratos no filtro"} tom={maior?.alertaConcentracao ? "alerta" : "neutro"} />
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
            <button className="rounded-lg bg-primario px-4 py-1.5 text-sm font-semibold text-white hover:bg-primario-escuro">Filtrar</button>
            {(ano || situacao) && <Link href="/fornecedores" className={chip(false)}>Limpar filtros</Link>}
          </form>
        </Cartao>

        {r.fornecedores.some((f) => f.alertaConcentracao) && (
          <p role="status" className="mb-6 rounded-card border border-amber-200 bg-alerta-suave px-5 py-3 text-sm text-alerta">
            Atenção: {r.fornecedores.filter((f) => f.alertaConcentracao).map((f) => f.nome).join(", ")} {r.fornecedores.filter((f) => f.alertaConcentracao).length > 1 ? "superam" : "supera"} {fornecedores.LIMITE_ALERTA_PERCENTUAL}% do valor contratado no recorte. Vale conferir se a distribuição foi planejada.
          </p>
        )}

        <Cartao titulo="Fornecedores por valor contratado">
          {r.fornecedores.length === 0 ? (
            <Vazio titulo="Nenhum contrato no recorte" texto="Ajuste os filtros ou cadastre contratos para ver a distribuição por fornecedor." />
          ) : (
            <Tabela colunas={[{ rotulo: "Fornecedor" }, { rotulo: "Contratos", alinhar: "direita" }, { rotulo: "Valor total", alinhar: "direita" }, { rotulo: "Participação", alinhar: "direita" }, { rotulo: "Aditivos", alinhar: "direita" }, { rotulo: "Acrescido", alinhar: "direita" }, { rotulo: "Penalidades", alinhar: "direita" }, { rotulo: "Ocorrências abertas", alinhar: "direita" }, { rotulo: "Sinais" }]}>
              {r.fornecedores.map((f) => (
                <tr key={f.cnpj}>
                  <td className="px-5 py-3.5"><Link href={href({ ano, situacao, cnpj: f.cnpj })} className="font-semibold text-primario hover:underline">{f.nome}</Link><p className="tabular text-xs text-texto-suave">{formatarCnpj(f.cnpj)}</p></td>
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
          <Cartao className="mt-6" titulo={`Contratos de ${selecionado.nome}`} acao={<Link href={href({ ano, situacao })} className="text-xs font-medium text-primario hover:underline">Fechar</Link>}>
            <Tabela colunas={[{ rotulo: "Número" }, { rotulo: "Objeto" }, { rotulo: "Vigência" }, { rotulo: "Valor global", alinhar: "direita" }, { rotulo: "Situação" }]}>
              {contratosDoFornecedor.map((c) => {
                const [tom, rotulo] = SITUACOES[c.situacao];
                return (
                  <tr key={c.id}>
                    <td className="px-5 py-3.5"><Link href={`/contratos/${c.id}`} className="font-semibold text-primario hover:underline">{c.numero}</Link></td>
                    <td className="px-5 py-3.5">{c.objeto}</td>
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
