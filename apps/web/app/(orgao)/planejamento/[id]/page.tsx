import Link from "next/link";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { comOrganizacao } from "@contratacao/db/client";
import { exercicios, itensPlano, planosContratacao, processosPreparatorios } from "@contratacao/db/schema";
import { planejamento } from "@contratacao/domain";
import { CampoControle, campoControle, linkControle } from "@/components/campos-controle";
import { FormularioControle } from "@/components/formulario-controle";
import { Cabecalho, Cartao, Selo, Vazio } from "@/components/ui";
import { formatarData, formatarMoeda } from "@/lib/formatar";
import { podeGerirControle, uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";
import { fatoresDaMatriz, MatrizRisco } from "../matriz-risco";

const estadoPlano = { em_elaboracao: "Em elaboração", classificado: "Classificado", aprovado: "Aprovado" };
const origemPlano = { manual: "Manual", importacao_pca: "Importação de PCA", importacao_csv: "Importação de CSV" };

const dicasRisco = {
  criticidade: "Se vazio, calculada pelo valor estimado.",
  dependencia: undefined,
  historico: undefined,
  folga: "Informe a escala ou preencha a folga em dias.",
} as const;

function CamposRisco({ item }: { item?: typeof itensPlano.$inferSelect }) {
  return (
    <>
      {fatoresDaMatriz.map(([nome, rotulo]) => (
        <CampoControle key={nome} rotulo={rotulo + " (1 a 5)"} dica={dicasRisco[nome]}>
          <input name={nome} type="number" min={1} max={5} step="0.0001"
            required={nome === "dependencia" || nome === "historico"}
            defaultValue={item?.fatoresRisco?.[nome]} className={campoControle} />
        </CampoControle>
      ))}
      <CampoControle rotulo="Folga em dias" dica="Se preenchida, determina a escala de folga.">
        <input name="folgaDias" type="number" min={0} max={9999} className={campoControle} />
      </CampoControle>
    </>
  );
}

export default async function PaginaExercicio({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sessao = await getSessao();
  if (!uuidValido(id) || sessao.papel === "fornecedor") notFound();
  const orgaoId = sessao.organizacaoId;
  const { exercicio, planos, itens, processos } = await comOrganizacao(orgaoId, async (tx) => {
    const [exercicio] = await tx.select().from(exercicios).where(and(eq(exercicios.orgaoId, orgaoId), eq(exercicios.id, id)));
    if (!exercicio) notFound();
    const planos = await tx.select().from(planosContratacao)
      .where(and(eq(planosContratacao.orgaoId, orgaoId), eq(planosContratacao.exercicioId, id))).orderBy(desc(planosContratacao.versao));
    const itens = planos.length ? await tx.select().from(itensPlano)
      .where(and(eq(itensPlano.orgaoId, orgaoId), inArray(itensPlano.planoId, planos.map((plano) => plano.id))))
      .orderBy(asc(itensPlano.objeto), asc(itensPlano.id)) : [];
    const processos = itens.length ? await tx.select({ id: processosPreparatorios.id, itemPlanoId: processosPreparatorios.itemPlanoId })
      .from(processosPreparatorios)
      .innerJoin(itensPlano, and(eq(itensPlano.orgaoId, processosPreparatorios.orgaoId), eq(itensPlano.id, processosPreparatorios.itemPlanoId)))
      .where(and(eq(processosPreparatorios.orgaoId, orgaoId), inArray(itensPlano.planoId, planos.map((plano) => plano.id)))) : [];
    return { exercicio, planos, itens, processos };
  });
  const processoDoItem = new Map(processos.map((processo) => [processo.itemPlanoId, processo.id]));
  const podeIniciarFase = podeGerirControle(sessao.papel);
  const podeEditar = podeGerirControle(sessao.papel) && exercicio.status === "aberto";

  return (
    <>
      <Link href="/planejamento" className={`mb-3 inline-block text-sm ${linkControle}`}>Voltar aos exercícios</Link>
      <Cabecalho titulo={`Exercício ${exercicio.ano}`}
        descricao={exercicio.status === "aberto" ? `Aberto em ${formatarData(exercicio.dataAbertura)}` : `Fechado em ${formatarData(exercicio.dataFechamento)}`}
        acao={<Link href={`/planejamento/${id}/relatorios`} className={linkControle}>Relatórios de risco</Link>} />
      <div className="space-y-5">
        <Cartao titulo="Plano de contratações anual (PCA)">
          {podeEditar && (
            <div className="flex flex-wrap">
              <FormularioControle rota="/planejamento" acao="criar_plano" campos={{ exercicioId: id }} botao="Criar versão do PCA" />
              <FormularioControle rota="/planejamento" acao="importar_pca_pncp" campos={{ exercicioId: id }} botao="Importar PCA do PNCP" />
            </div>
          )}
          {!planos.length && <Vazio titulo="Nenhum PCA" texto="As versões do plano deste exercício aparecerão aqui." />}
        </Cartao>
        {planos.map((plano) => {
          const itensDoPlano = itens.filter((item) => item.planoId === plano.id);
          const editavel = podeEditar && plano.status !== "aprovado";
          const campos = { exercicioId: id, planoId: plano.id };
          const matriz = itensDoPlano.flatMap((item) => item.classeRisco && item.fatoresRisco
            ? [{ id: item.id, objeto: item.objeto, planoVersao: plano.versao, ...planejamento.calcularRisco(item.fatoresRisco) }] : []);
          return (
            <Cartao key={plano.id} titulo={`PCA · Versão ${plano.versao}`} acao={<Selo>{estadoPlano[plano.status]}</Selo>}>
              <p className="px-5 py-3 text-sm text-texto-suave">{origemPlano[plano.origem]} · {formatarData(plano.dataImportacao)}</p>
              {plano.origem === "importacao_pca" && editavel && (
                <p className="px-5 pb-3 text-sm text-texto-suave">
                  A importação usa o valor e a data desejada para calcular o risco inicial, com dependência e histórico em 3. Revise os fatores antes de aprovar.
                </p>
              )}
              {matriz.length > 0 && <MatrizRisco itens={matriz} />}
              {itensDoPlano.length ? (
                <ul className="divide-y divide-borda border-t border-borda">
                  {itensDoPlano.map((item) => (
                    <li key={item.id} id={`item-${item.id}`} className="scroll-mt-4 px-5 py-3 text-sm">
                      <details>
                        <summary className="cursor-pointer font-medium">{item.objeto}{!item.classeRisco && " · A classificar"}</summary>
                        <dl className="mt-3 grid gap-2 text-texto-suave sm:grid-cols-3">
                          <div><dt>Quantidade</dt><dd>{item.quantidade === null ? "—" : Number(item.quantidade).toLocaleString("pt-BR", { maximumFractionDigits: 4 })}</dd></div>
                          <div><dt>Valor estimado</dt><dd>{item.valorEstimado === null ? "—" : formatarMoeda(item.valorEstimado)}</dd></div>
                          <div><dt>Prazo</dt><dd>{formatarData(item.prazo)}</dd></div>
                          <div><dt>Unidade responsável</dt><dd>{item.unidadeResponsavel ?? "—"}</dd></div>
                          {item.categoria && <div><dt>Categoria</dt><dd>{item.categoria}</dd></div>}
                          <div><dt>Dotação</dt><dd>{item.dotacao ?? "—"}</dd></div>
                        </dl>
                        {processoDoItem.has(item.id) ? (
                          <p className="mt-3">
                            <Link href={`/fase-preparatoria/${processoDoItem.get(item.id)}`} className={linkControle}>Abrir fase preparatória</Link>
                          </p>
                        ) : podeIniciarFase && (
                          <FormularioControle rota="/fase-preparatoria" acao="criar_processo" campos={{ itemId: item.id }} botao="Iniciar fase preparatória" abrirRegistro />
                        )}
                        {editavel && (
                          <FormularioControle rota="/planejamento" acao="reavaliar_item" campos={{ ...campos, itemId: item.id }} botao="Reavaliar risco">
                            <CamposRisco item={item} />
                          </FormularioControle>
                        )}
                      </details>
                    </li>
                  ))}
                </ul>
              ) : <Vazio titulo="Nenhum item" texto="Inclua as contratações previstas no plano." />}
              {editavel && (
                <details className="border-t border-borda">
                  <summary className="cursor-pointer px-5 py-3 text-sm font-semibold">Incluir item</summary>
                  <FormularioControle rota="/planejamento" acao="incluir_item" campos={campos} botao="Incluir e calcular risco">
                    <CampoControle rotulo="Objeto" amplo><input name="objeto" required maxLength={600} className={campoControle} /></CampoControle>
                    <CampoControle rotulo="Quantidade"><input name="quantidade" inputMode="decimal" maxLength={16} className={campoControle} /></CampoControle>
                    <CampoControle rotulo="Valor estimado (R$)"><input name="valorEstimado" inputMode="decimal" maxLength={16} className={campoControle} /></CampoControle>
                    <CampoControle rotulo="Unidade responsável"><input name="unidadeResponsavel" maxLength={160} className={campoControle} /></CampoControle>
                    <CampoControle rotulo="Prazo"><input name="prazo" type="date" className={campoControle} /></CampoControle>
                    <CampoControle rotulo="Dotação"><input name="dotacao" maxLength={160} className={campoControle} /></CampoControle>
                    <CamposRisco />
                  </FormularioControle>
                </details>
              )}
              {editavel && plano.status === "classificado" && (
                <FormularioControle rota="/planejamento" acao="aprovar_plano" campos={campos} botao="Aprovar PCA" />
              )}
            </Cartao>
          );
        })}
        {podeEditar && (
          <Cartao titulo="Encerramento">
            <p className="px-5 pt-3 text-sm text-texto-suave">O fechamento encerra a edição dos planos deste exercício.</p>
            <FormularioControle rota="/planejamento" acao="fechar_exercicio" campos={{ exercicioId: id }} botao="Fechar exercício" />
          </Cartao>
        )}
      </div>
    </>
  );
}
