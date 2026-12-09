import Link from "next/link";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import { notFound } from "next/navigation";
import { comOrganizacao } from "@contratacao/db/client";
import { evidenciasControle, recomendacoesControle, situacoesControle, usuario } from "@contratacao/db/schema";
import { CampoControle, campoControle, linkControle } from "@/components/campos-controle";
import { FormularioControle } from "@/components/formulario-controle";
import { Cabecalho, Cartao, Selo, Vazio } from "@/components/ui";
import { ACEITA } from "@/lib/armazenamento";
import { formatarData, formatarDataHora } from "@/lib/formatar";
import { podeGerirControle, uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";
import { CamposAcompanhamento, rotulosOrigem, rotulosSituacao, situacaoAtual } from "../campos";

export default async function PaginaRecomendacao({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sessao = await getSessao();
  if (!uuidValido(id) || sessao.papel === "fornecedor") notFound();
  const orgaoId = sessao.organizacaoId;
  const podeEditar = podeGerirControle(sessao.papel);
  const { rec, responsavel, anterior, responsaveis, evidencias } = await comOrganizacao(orgaoId, async (tx) => {
    const [linha] = await tx.select({ rec: recomendacoesControle, responsavel: usuario.nome }).from(recomendacoesControle)
      .leftJoin(usuario, and(eq(usuario.id, recomendacoesControle.responsavelId), eq(usuario.organizacaoId, orgaoId)))
      .where(and(eq(recomendacoesControle.orgaoId, orgaoId), eq(recomendacoesControle.id, id)));
    if (!linha) notFound();
    const { rec, responsavel } = linha;
    const [anterior] = rec.cicloAnteriorId ? await tx.select().from(recomendacoesControle)
      .where(and(eq(recomendacoesControle.orgaoId, orgaoId), eq(recomendacoesControle.id, rec.cicloAnteriorId))) : [];
    const responsaveis = podeEditar ? await tx.select({ id: usuario.id, nome: usuario.nome }).from(usuario)
      .where(and(eq(usuario.organizacaoId, orgaoId), ne(usuario.papel, "fornecedor"))).orderBy(asc(usuario.nome)) : [];
    const evidencias = await tx.select({ evidencia: evidenciasControle, autor: usuario.nome }).from(evidenciasControle)
      .leftJoin(usuario, and(eq(usuario.id, evidenciasControle.autorId), eq(usuario.organizacaoId, orgaoId)))
      .where(and(eq(evidenciasControle.orgaoId, orgaoId), eq(evidenciasControle.entidadeId, id)))
      .orderBy(desc(evidenciasControle.versao));
    return { rec, responsavel, anterior, responsaveis, evidencias };
  });
  const situacao = situacaoAtual(rec);
  return (
    <>
      <Link href="/determinacoes" className={`mb-3 inline-block text-sm ${linkControle}`}>Voltar às recomendações</Link>
      <Cabecalho titulo={rec.tema} descricao={`${rotulosOrigem[rec.origem]} · ${rec.numero}`}
        acao={<Selo tom={situacao === "vencida" ? "erro" : situacao === "atendida" ? "sucesso" : "neutro"}>{rotulosSituacao[situacao]}</Selo>} />
      <div className="space-y-5">
        <Cartao titulo="Determinação">
          <div className="space-y-4 px-5 py-4 text-sm">
            <p className="whitespace-pre-wrap">{rec.determinacao}</p>
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 [&_dt]:text-texto-suave">
              <div><dt>Processo</dt><dd>{rec.processo ?? "—"}</dd></div>
              <div><dt>Responsável</dt><dd>{responsavel ?? "—"}</dd></div>
              <div><dt>Prazo</dt><dd>{formatarData(rec.prazo)}</dd></div>
              <div><dt>Reincidência</dt><dd>{rec.reincidencia ? "Sim" : "Não"}</dd></div>
              {anterior && <div className="sm:col-span-2"><dt>Ciclo anterior</dt><dd><Link className={linkControle} href={`/determinacoes/${anterior.id}`}>{rotulosOrigem[anterior.origem]} · {anterior.numero}</Link></dd></div>}
            </dl>
          </div>
        </Cartao>
        {podeEditar && (
          <Cartao titulo="Acompanhamento">
            <FormularioControle key={rec.atualizadoEm.toISOString()} rota="/determinacoes" acao="atualizar_recomendacao"
              campos={{ recomendacaoId: id }} botao="Salvar acompanhamento">
              <CamposAcompanhamento responsaveis={responsaveis} recomendacao={rec} />
              <CampoControle rotulo="Situação registrada">
                <select name="situacao" required defaultValue={rec.situacao} className={campoControle}>
                  {situacoesControle.map((valor) => <option key={valor} value={valor}>{rotulosSituacao[valor]}</option>)}
                </select>
              </CampoControle>
            </FormularioControle>
          </Cartao>
        )}
        <Cartao titulo="Evidências">
          {evidencias.length ? (
            <ul className="divide-y divide-borda">
              {evidencias.map(({ evidencia, autor }) => (
                <li key={evidencia.id} className="px-5 py-3 text-sm">
                  <a href={`/api/determinacoes/evidencias/${evidencia.id}`} className={linkControle}>{evidencia.nomeArquivo}</a>
                  <p className="mt-1 text-texto-suave">Versão {evidencia.versao} · {formatarDataHora(evidencia.data)} · {autor ?? "—"}</p>
                  <p className="mt-1 break-all font-mono text-xs">SHA-256 {evidencia.hash}</p>
                </li>
              ))}
            </ul>
          ) : <Vazio titulo="Nenhuma evidência anexada" texto="Os documentos de atendimento da recomendação aparecerão aqui." />}
          {podeEditar && (
            <FormularioControle rota="/determinacoes" acao="anexar_evidencia" campos={{ recomendacaoId: id }} botao="Anexar evidência">
              <CampoControle rotulo="Arquivo (até 15 MB)">
                <input name="arquivo" type="file" accept={ACEITA} required className={campoControle} />
              </CampoControle>
            </FormularioControle>
          )}
        </Cartao>
      </div>
    </>
  );
}
