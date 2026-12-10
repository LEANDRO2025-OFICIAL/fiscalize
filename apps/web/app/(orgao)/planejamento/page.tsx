import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { comOrganizacao } from "@contratacao/db/client";
import { exercicios } from "@contratacao/db/schema";
import { CampoControle, campoControle, linkControle } from "@/components/campos-controle";
import { FormularioControle } from "@/components/formulario-controle";
import { Cabecalho, Cartao, Selo, Tabela, Vazio } from "@/components/ui";
import { formatarData } from "@/lib/formatar";
import { podeGerirControle } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";

export default async function PaginaPlanejamento() {
  const sessao = await getSessao();
  if (sessao.papel === "fornecedor") notFound();
  const lista = await comOrganizacao(sessao.organizacaoId, (tx) => tx.select().from(exercicios)
    .where(eq(exercicios.orgaoId, sessao.organizacaoId)).orderBy(desc(exercicios.ano)));

  return (
    <>
      <Cabecalho titulo="Planejamento de contratações" descricao="Exercícios, planos de contratações anuais e relatórios de risco." acao={<a href="/api/exportar/pca" download className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-primario ring-1 ring-inset ring-slate-200 hover:bg-slate-50">Exportar CSV</a>} />
      <div className="space-y-5">
        {podeGerirControle(sessao.papel) && (
          <Cartao titulo="Abrir exercício">
            <FormularioControle rota="/planejamento" acao="abrir_exercicio" botao="Abrir exercício" abrirRegistro>
              <CampoControle rotulo="Ano">
                <input name="ano" type="number" min={1} max={9999} required className={campoControle} />
              </CampoControle>
            </FormularioControle>
          </Cartao>
        )}
        <Cartao titulo="Exercícios">
          {lista.length ? (
            <Tabela colunas={["Ano", "Situação", "Abertura", "Fechamento"].map((rotulo) => ({ rotulo }))}>
              {lista.map((exercicio) => (
                <tr key={exercicio.id}>
                  <td className="px-5 py-3"><Link href={`/planejamento/${exercicio.id}`} className={linkControle}>{exercicio.ano}</Link></td>
                  <td className="px-5 py-3"><Selo tom={exercicio.status === "aberto" ? "sucesso" : "neutro"}>{exercicio.status === "aberto" ? "Aberto" : "Fechado"}</Selo></td>
                  <td className="px-5 py-3">{formatarData(exercicio.dataAbertura)}</td>
                  <td className="px-5 py-3">{formatarData(exercicio.dataFechamento)}</td>
                </tr>
              ))}
            </Tabela>
          ) : <Vazio titulo="Nenhum exercício" texto="Abra um exercício para cadastrar o plano de contratações." />}
        </Cartao>
      </div>
    </>
  );
}
