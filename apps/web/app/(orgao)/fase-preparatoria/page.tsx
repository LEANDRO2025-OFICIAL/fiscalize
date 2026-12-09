import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { comOrganizacao } from "@contratacao/db/client";
import { cotacoesPreco, documentosPreparatorios, processosPreparatorios } from "@contratacao/db/schema";
import { planejamento } from "@contratacao/domain";
import { linkControle } from "@/components/campos-controle";
import { Cabecalho, Cartao, Selo, Tabela, Vazio } from "@/components/ui";
import { formatarData } from "@/lib/formatar";
import { estadoDoProcesso } from "@/lib/fase-preparatoria";
import { getSessao } from "@/lib/sessao";
import { SeloEtapa } from "./partes";

export default async function PaginaFasePreparatoria() {
  const sessao = await getSessao();
  if (sessao.papel === "fornecedor") notFound();
  const orgaoId = sessao.organizacaoId;
  const { processos, documentos, cotacoes } = await comOrganizacao(orgaoId, async (tx) => ({
    processos: await tx.select().from(processosPreparatorios)
      .where(eq(processosPreparatorios.orgaoId, orgaoId)).orderBy(desc(processosPreparatorios.atualizadoEm)).limit(200),
    documentos: await tx.select().from(documentosPreparatorios).where(eq(documentosPreparatorios.orgaoId, orgaoId)),
    cotacoes: await tx.select({ processoId: cotacoesPreco.processoId, total: sql<number>`count(*)::int` }).from(cotacoesPreco)
      .where(and(eq(cotacoesPreco.orgaoId, orgaoId))).groupBy(cotacoesPreco.processoId),
  }));
  const totalCotacoes = new Map(cotacoes.map((c) => [c.processoId, c.total]));

  return (
    <>
      <Cabecalho titulo="Fase preparatória"
        descricao="Do item do PCA à licitação: DFD, pesquisa de preços, ETP e TR (Lei 14.133/2021, art. 18)." />
      <Cartao titulo="Processos">
        {processos.length ? (
          <Tabela colunas={["Objeto", ...planejamento.ETAPAS.map((e) => planejamento.ROTULO_ETAPA[e]), "Licitação", "Atualizado em"].map((rotulo) => ({ rotulo }))}>
            {processos.map((processo) => {
              const andamento = planejamento.andamentoProcesso(estadoDoProcesso(
                processo, totalCotacoes.get(processo.id) ?? 0, documentos.filter((d) => d.processoId === processo.id),
              ));
              return (
                <tr key={processo.id}>
                  <td className="max-w-md px-5 py-3"><Link href={`/fase-preparatoria/${processo.id}`} className={linkControle}>{processo.objeto}</Link></td>
                  {andamento.map((etapa) => <td key={etapa.etapa} className="px-5 py-3"><SeloEtapa situacao={etapa.situacao} /></td>)}
                  <td className="px-5 py-3">{processo.licitacaoId ? <Selo tom="sucesso">Vinculada</Selo> : "—"}</td>
                  <td className="px-5 py-3">{formatarData(processo.atualizadoEm)}</td>
                </tr>
              );
            })}
          </Tabela>
        ) : (
          <Vazio titulo="Nenhum processo" texto="Abra um exercício em Planejamento e use “Iniciar fase preparatória” em um item do PCA." />
        )}
      </Cartao>
    </>
  );
}
