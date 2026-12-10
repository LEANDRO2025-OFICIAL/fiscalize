import Link from "next/link";
import { and, asc, eq, ne } from "drizzle-orm";
import { notFound } from "next/navigation";
import { comOrganizacao } from "@contratacao/db/client";
import { origensControle, recomendacoesControle, usuario } from "@contratacao/db/schema";
import { CampoControle, campoControle, linkControle } from "@/components/campos-controle";
import { FormularioControle } from "@/components/formulario-controle";
import { Cabecalho, Cartao, Selo, Tabela, Vazio } from "@/components/ui";
import { formatarData } from "@/lib/formatar";
import { podeGerirControle } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";
import { CamposAcompanhamento, rotulosOrigem, rotulosSituacao, situacaoAtual } from "./campos";

export default async function PaginaDeterminacoes() {
  const sessao = await getSessao();
  if (sessao.papel === "fornecedor") notFound();
  const orgaoId = sessao.organizacaoId;
  const podeEditar = podeGerirControle(sessao.papel);
  const { lista, responsaveis } = await comOrganizacao(orgaoId, async (tx) => {
    const lista = await tx.select().from(recomendacoesControle)
      .where(eq(recomendacoesControle.orgaoId, orgaoId)).orderBy(asc(recomendacoesControle.prazo), asc(recomendacoesControle.numero));
    const responsaveis = podeEditar ? await tx.select({ id: usuario.id, nome: usuario.nome }).from(usuario)
      .where(and(eq(usuario.organizacaoId, orgaoId), ne(usuario.papel, "fornecedor"))).orderBy(asc(usuario.nome)) : [];
    return { lista, responsaveis };
  });

  return (
    <>
      <Cabecalho titulo="Determinações e recomendações" descricao="Acompanhe os prazos e reúna as evidências de atendimento." acao={<a href="/api/exportar/determinacoes" download className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-primario ring-1 ring-inset ring-slate-200 hover:bg-slate-50">Exportar CSV</a>} />
      <div className="space-y-5">
        <Cartao titulo="Recomendações">
          {lista.length ? (
            <Tabela colunas={["Origem e número", "Tema", "Prazo", "Situação", "Reincidência"].map((rotulo) => ({ rotulo }))}>
              {lista.map((rec) => {
                const situacao = situacaoAtual(rec);
                return (
                  <tr key={rec.id}>
                    <td className="px-5 py-3"><Link href={`/determinacoes/${rec.id}`} className={linkControle}>{rotulosOrigem[rec.origem]} · {rec.numero}</Link></td>
                    <td className="px-5 py-3">{rec.tema}</td>
                    <td className="px-5 py-3">{formatarData(rec.prazo)}</td>
                    <td className="px-5 py-3"><Selo tom={situacao === "vencida" ? "erro" : situacao === "atendida" ? "sucesso" : "neutro"}>{rotulosSituacao[situacao]}</Selo></td>
                    <td className="px-5 py-3">{rec.reincidencia ? "Sim" : "Não"}</td>
                  </tr>
                );
              })}
            </Tabela>
          ) : <Vazio titulo="Nenhuma recomendação cadastrada" texto="As recomendações do TCU, TCE, CGU e da auditoria interna aparecerão aqui." />}
        </Cartao>
        {podeEditar && (
          <Cartao titulo="Nova recomendação">
            <FormularioControle rota="/determinacoes" acao="criar_recomendacao" botao="Registrar recomendação" abrirRegistro>
              <CampoControle rotulo="Origem">
                <select name="origem" required defaultValue="" className={campoControle}>
                  <option value="" disabled>Selecione a origem</option>
                  {origensControle.map((origem) => <option key={origem} value={origem}>{rotulosOrigem[origem]}</option>)}
                </select>
              </CampoControle>
              <CampoControle rotulo="Número"><input name="numero" required maxLength={80} className={campoControle} /></CampoControle>
              <CampoControle rotulo="Processo"><input name="processo" maxLength={160} className={campoControle} /></CampoControle>
              <CampoControle rotulo="Tema"><input name="tema" required maxLength={200} className={campoControle} /></CampoControle>
              <CampoControle rotulo="Determinação" amplo><textarea name="determinacao" required maxLength={4000} rows={3} className={campoControle} /></CampoControle>
              <CamposAcompanhamento responsaveis={responsaveis} />
              <CampoControle rotulo="Recomendação do ciclo anterior">
                <select name="cicloAnteriorId" className={campoControle}>
                  <option value="">Sem vínculo</option>
                  {lista.map((rec) => <option key={rec.id} value={rec.id}>{rotulosOrigem[rec.origem]} · {rec.numero} · {rec.tema}</option>)}
                </select>
              </CampoControle>
              <label className="self-center text-sm font-medium">
                <input type="checkbox" name="reincidencia" value="sim" className="mr-2" />Reincidência
              </label>
            </FormularioControle>
          </Cartao>
        )}
      </div>
    </>
  );
}
