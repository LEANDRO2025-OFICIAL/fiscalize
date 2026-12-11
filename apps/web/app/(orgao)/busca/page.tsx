import Link from "next/link";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { notFound } from "next/navigation";
import { comOrganizacao } from "@contratacao/db/client";
import { ataRegistroPreco, contrato, licitacao, ocorrencia, itensPlano, planosContratacao, processosPreparatorios, recomendacoesControle } from "@contratacao/db/schema";
import { Cabecalho, Cartao, Vazio } from "@/components/ui";
import { linkControle } from "@/components/campos-controle";
import { ACENTOS, BUSCA_MAX, BUSCA_MIN, SEM_ACENTOS, destacar, normalizarTermo, padraoLike, trecho } from "@/lib/busca";
import { getSessao } from "@/lib/sessao";

const LIMITE = 10;

// Coluna sem acento (translate fixo, sem depender de extensão); o padrão chega parametrizado.
const semAcento = (coluna: AnyPgColumn) => sql`translate(${coluna}::text, ${ACENTOS}, ${SEM_ACENTOS})`;
const contem = (padrao: string, ...colunas: AnyPgColumn[]): SQL =>
  or(...colunas.map((c) => ilike(semAcento(c), padrao)))!;

type Achado = { id: string; href: string; titulo: string; texto: string };

function Marcado({ texto, termo }: { texto: string; termo: string }) {
  return (
    <>
      {destacar(texto, termo).map((p, i) =>
        p.destaque ? <mark key={i} className="rounded bg-amber-200 px-0.5 text-inherit">{p.texto}</mark> : <span key={i}>{p.texto}</span>,
      )}
    </>
  );
}

export default async function PaginaBusca({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const sessao = await getSessao();
  if (sessao.papel === "fornecedor") notFound();
  const orgaoId = sessao.organizacaoId;
  const { q } = await searchParams;
  const bruto = Array.isArray(q) ? q[0] : q;
  const termo = normalizarTermo(bruto);

  if (!termo) {
    return (
      <>
        <Cabecalho titulo="Busca" descricao="Procure contratos, atas, licitações, determinações, itens do PCA, processos e ocorrências." />
        <Vazio
          titulo={bruto?.trim() ? "Termo de busca inválido" : "Digite um termo para buscar"}
          texto={`Use de ${BUSCA_MIN} a ${BUSCA_MAX} caracteres no campo de busca do topo.`}
        />
      </>
    );
  }

  const padrao = padraoLike(termo);
  const grupos = await comOrganizacao(orgaoId, async (tx) => {
    const [contratos, atas, licitacoes, determinacoes, itens, processos, ocorrencias] = await Promise.all([
      tx.select({ id: contrato.id, numero: contrato.numero, objeto: contrato.objeto, fornecedor: contrato.fornecedorNome }).from(contrato)
        .where(and(eq(contrato.organizacaoId, orgaoId), contem(padrao, contrato.numero, contrato.objeto, contrato.fornecedorNome)))
        .orderBy(desc(contrato.criadoEm)).limit(LIMITE),
      tx.select({ id: ataRegistroPreco.id, numero: ataRegistroPreco.numero, ano: ataRegistroPreco.ano,
        objeto: ataRegistroPreco.objeto, fornecedor: ataRegistroPreco.fornecedorNome }).from(ataRegistroPreco)
        .where(and(eq(ataRegistroPreco.organizacaoId, orgaoId), or(
          contem(padrao, ataRegistroPreco.numero, ataRegistroPreco.objeto, ataRegistroPreco.fornecedorNome, ataRegistroPreco.fornecedorCnpj),
          ilike(sql`concat(${ataRegistroPreco.numero}, '/', ${ataRegistroPreco.ano})`, padrao),
        ))).orderBy(desc(ataRegistroPreco.criadoEm)).limit(LIMITE),
      tx.select({ id: licitacao.id, numero: licitacao.numero, objeto: licitacao.objeto }).from(licitacao)
        .where(and(eq(licitacao.organizacaoId, orgaoId), contem(padrao, licitacao.numero, licitacao.objeto)))
        .orderBy(desc(licitacao.criadoEm)).limit(LIMITE),
      tx.select({ id: recomendacoesControle.id, numero: recomendacoesControle.numero, tema: recomendacoesControle.tema, determinacao: recomendacoesControle.determinacao }).from(recomendacoesControle)
        .where(and(eq(recomendacoesControle.orgaoId, orgaoId), contem(padrao, recomendacoesControle.numero, recomendacoesControle.tema, recomendacoesControle.determinacao)))
        .orderBy(desc(recomendacoesControle.prazo)).limit(LIMITE),
      tx.select({ id: itensPlano.id, objeto: itensPlano.objeto, exercicioId: planosContratacao.exercicioId }).from(itensPlano)
        .innerJoin(planosContratacao, and(eq(planosContratacao.orgaoId, itensPlano.orgaoId), eq(planosContratacao.id, itensPlano.planoId)))
        .where(and(eq(itensPlano.orgaoId, orgaoId), contem(padrao, itensPlano.objeto))).limit(LIMITE),
      tx.select({ id: processosPreparatorios.id, objeto: processosPreparatorios.objeto }).from(processosPreparatorios)
        .where(and(eq(processosPreparatorios.orgaoId, orgaoId), contem(padrao, processosPreparatorios.objeto))).limit(LIMITE),
      tx.select({ id: ocorrencia.id, contratoId: ocorrencia.contratoId, tipo: ocorrencia.tipo, descricao: ocorrencia.descricao }).from(ocorrencia)
        .where(and(eq(ocorrencia.organizacaoId, orgaoId), contem(padrao, ocorrencia.descricao, ocorrencia.tipo)))
        .orderBy(desc(ocorrencia.criadoEm)).limit(LIMITE),
    ]);
    const lista: { titulo: string; achados: Achado[] }[] = [
      { titulo: "Contratos", achados: contratos.map((c) => ({ id: c.id, href: `/contratos/${c.id}`, titulo: c.numero, texto: `${c.objeto} · ${c.fornecedor}` })) },
      { titulo: "Atas de registro de preços", achados: atas.map((a) => ({ id: a.id, href: `/atas/${a.id}`, titulo: `${a.numero}/${a.ano}`, texto: `${a.objeto} · ${a.fornecedor}` })) },
      { titulo: "Licitações", achados: licitacoes.map((l) => ({ id: l.id, href: `/licitacoes/${l.id}`, titulo: l.numero, texto: l.objeto })) },
      { titulo: "Determinações", achados: determinacoes.map((d) => ({ id: d.id, href: `/determinacoes/${d.id}`, titulo: d.numero, texto: `${d.tema} · ${d.determinacao}` })) },
      { titulo: "Itens do PCA", achados: itens.map((i) => ({ id: i.id, href: `/planejamento/${i.exercicioId}`, titulo: "Item do plano", texto: i.objeto })) },
      { titulo: "Processos da fase preparatória", achados: processos.map((p) => ({ id: p.id, href: `/fase-preparatoria/${p.id}`, titulo: "Processo preparatório", texto: p.objeto })) },
      { titulo: "Ocorrências", achados: ocorrencias.map((o) => ({ id: o.id, href: `/contratos/${o.contratoId}`, titulo: o.tipo, texto: o.descricao })) },
    ];
    return lista;
  });

  const total = grupos.reduce((n, g) => n + g.achados.length, 0);

  return (
    <>
      <Cabecalho titulo="Busca" descricao={`Resultados para "${termo}" (até ${LIMITE} por grupo).`} />
      {total === 0 ? (
        <Vazio titulo="Nada encontrado" texto="Nenhum registro do órgão contém esse termo." />
      ) : (
        <div className="space-y-5">
          {grupos.filter((g) => g.achados.length).map((g) => (
            <Cartao key={g.titulo} titulo={`${g.titulo} (${g.achados.length})`}>
              <ul className="divide-y divide-borda">
                {g.achados.map((a) => (
                  <li key={a.id} className="px-5 py-3">
                    <Link href={a.href} className={linkControle}><Marcado texto={a.titulo} termo={termo} /></Link>
                    <p className="mt-0.5 text-sm text-texto-suave"><Marcado texto={trecho(a.texto, termo)} termo={termo} /></p>
                  </li>
                ))}
              </ul>
            </Cartao>
          ))}
        </div>
      )}
    </>
  );
}
