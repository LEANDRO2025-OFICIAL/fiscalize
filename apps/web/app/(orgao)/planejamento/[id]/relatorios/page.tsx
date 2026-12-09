import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { comOrganizacao } from "@contratacao/db/client";
import { exercicios, relatoriosRisco, usuario } from "@contratacao/db/schema";
import { CampoControle, campoControle, linkControle } from "@/components/campos-controle";
import { FormularioControle } from "@/components/formulario-controle";
import { Cabecalho, Cartao, Vazio } from "@/components/ui";
import { formatarDataHora } from "@/lib/formatar";
import { podeGerirControle, uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";
import { MatrizRisco } from "../../matriz-risco";

export default async function PaginaRelatorios({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sessao = await getSessao();
  if (!uuidValido(id) || sessao.papel === "fornecedor") notFound();
  const orgaoId = sessao.organizacaoId;
  const { exercicio, relatorios } = await comOrganizacao(orgaoId, async (tx) => {
    const [exercicio] = await tx.select().from(exercicios).where(and(eq(exercicios.orgaoId, orgaoId), eq(exercicios.id, id)));
    if (!exercicio) notFound();
    const relatorios = await tx.select({ relatorio: relatoriosRisco, responsavel: usuario.nome }).from(relatoriosRisco)
      .leftJoin(usuario, and(eq(usuario.id, relatoriosRisco.responsavelId), eq(usuario.organizacaoId, orgaoId)))
      .where(and(eq(relatoriosRisco.orgaoId, orgaoId), eq(relatoriosRisco.exercicioId, id)))
      .orderBy(desc(relatoriosRisco.versao));
    return { exercicio, relatorios };
  });

  return (
    <>
      <Link href={`/planejamento/${id}`} className={`mb-3 inline-block text-sm ${linkControle}`}>Voltar ao exercício</Link>
      <Cabecalho titulo="Relatórios de risco" descricao={`Exercício ${exercicio.ano}`} />
      <div className="space-y-5">
        {podeGerirControle(sessao.papel) && (
          <Cartao titulo="Emitir relatório">
            <p className="px-5 pt-3 text-sm text-texto-suave">O relatório registra a matriz de risco da versão mais recente do PCA.</p>
            <FormularioControle rota="/planejamento" acao="emitir_relatorio" campos={{ exercicioId: id }} botao="Emitir relatório">
              <CampoControle rotulo="Parecer" amplo><textarea name="parecer" maxLength={4000} rows={3} className={campoControle} /></CampoControle>
            </FormularioControle>
          </Cartao>
        )}
        {!relatorios.length && <Cartao><Vazio titulo="Nenhum relatório emitido" texto="Os relatórios versionados ficarão disponíveis neste exercício." /></Cartao>}
        {relatorios.map(({ relatorio, responsavel }) => (
          <Cartao key={relatorio.id} titulo={`Relatório · Versão ${relatorio.versao}`}>
            <div className="space-y-2 px-5 py-3 text-sm">
              <p className="text-texto-suave">PCA v{relatorio.itens[0]?.planoVersao} · {formatarDataHora(relatorio.dataEmissao)} · {responsavel ?? "—"}</p>
              {relatorio.parecer && <p className="whitespace-pre-wrap">{relatorio.parecer}</p>}
            </div>
            <MatrizRisco itens={relatorio.itens} />
          </Cartao>
        ))}
      </div>
    </>
  );
}
