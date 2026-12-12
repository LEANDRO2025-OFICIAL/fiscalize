import Link from "next/link";
import { notFound } from "next/navigation";
import { transparencia } from "@contratacao/domain";
import { listarPortal } from "@/lib/transparencia";
import { Portal } from "../portal";

export const dynamic = "force-dynamic";

export default async function PaginaSecao({ params, searchParams }: {
  params: Promise<{ slug: string; secao: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug, secao } = await params;
  if (!transparencia.secaoPublica(secao)) notFound();
  const busca = await searchParams;
  const { q, pagina } = transparencia.filtrosPublicos(
    typeof busca.q === "string" ? busca.q : undefined,
    typeof busca.pagina === "string" ? busca.pagina : undefined,
  );
  const limite = transparencia.ITENS_POR_PAGINA;
  const portal = await listarPortal(slug, secao, q, (pagina - 1) * limite, limite + 1);
  if (!portal) notFound();
  const tabela = transparencia.montarTabela(secao, portal.registros.slice(0, limite));
  const caminho = `/transparencia/${slug}/${secao}`;
  const consulta = new URLSearchParams(q ? { q } : {});
  const hrefPagina = (p: number) => `${caminho}?${new URLSearchParams({ ...Object.fromEntries(consulta), pagina: String(p) })}`;

  return (
    <Portal slug={slug} nome={portal.nome} secao={secao}>
      <section className="mt-8">
        <h2 className="font-serif text-2xl font-semibold">{transparencia.secoes[secao]}</h2>
        {secao === "pagamentos" && <p className="mt-2 text-sm text-texto-suave">A posição indica o lugar do pagamento pendente em sua fila por fonte de recurso e categoria.</p>}
        <div className="my-4 flex flex-wrap items-end justify-between gap-3">
          <form action={caminho} className="flex flex-wrap items-end gap-2">
            <label className="grid gap-1 text-sm font-medium">
              Buscar {secao === "pagamentos" ? "por contrato" : secao}
              <input type="search" name="q" defaultValue={q} maxLength={transparencia.TAMANHO_BUSCA}
                className="rounded-lg border border-borda bg-white px-3 py-2" />
            </label>
            <button className="rounded-lg bg-primario px-4 py-2 text-sm font-semibold text-white">Buscar</button>
            {q && <Link prefetch={false} href={caminho} className="px-2 py-2 text-sm text-primario underline">Limpar</Link>}
          </form>
          <a href={`${caminho}/exportar?${consulta}`} className="rounded-lg border border-borda bg-white px-4 py-2 text-sm font-semibold text-primario">Baixar CSV</a>
        </div>
        {tabela.linhas.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border border-borda bg-white">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">{transparencia.secoes[secao]}</caption>
              <thead className="bg-fundo">
                <tr>{tabela.colunas.map((coluna) => <th className="px-3 py-3" key={coluna} scope="col">{coluna}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-borda">
                {tabela.linhas.map((linha, i) => (
                  <tr key={i}>{linha.map((valor, j) => <td className="whitespace-pre-line px-3 py-3 align-top" key={j}>{valor === null || valor === "" ? "Não informado" : valor}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="rounded-lg border border-borda bg-white p-5 text-sm text-texto-suave">Nenhum registro encontrado.</p>}
        {(pagina > 1 || portal.registros.length > limite) && (
          <nav aria-label="Paginação" className="mt-4 flex flex-wrap gap-4 text-sm">
            {pagina > 1 && <Link prefetch={false} href={hrefPagina(pagina - 1)} className="text-primario underline">Anterior</Link>}
            <span>Página {pagina}</span>
            {portal.registros.length > limite && <Link prefetch={false} href={hrefPagina(pagina + 1)} className="text-primario underline">Próxima</Link>}
          </nav>
        )}
      </section>
    </Portal>
  );
}
