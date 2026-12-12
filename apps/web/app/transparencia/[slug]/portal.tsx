import Link from "next/link";
import type { ReactNode } from "react";
import { transparencia } from "@contratacao/domain";

const secoes = Object.keys(transparencia.secoes).filter(transparencia.secaoPublica);

export function Portal({ slug, nome, secao, children }: {
  slug: string; nome: string; secao?: transparencia.Secao; children?: ReactNode;
}) {
  const caminho = `/transparencia/${slug}`;
  return (
    <main className="min-h-screen bg-fundo">
      <header className="bg-primario text-white">
        <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
          <Link href={caminho} prefetch={false} className="text-sm font-semibold underline-offset-4 hover:underline">
            CicloGov · Portal de transparência
          </Link>
          <h1 className="mt-3 font-serif text-3xl font-semibold">{nome}</h1>
          {slug === transparencia.SLUG_DEMONSTRACAO && <p className="mt-2 text-sm">Demonstração com dados fictícios</p>}
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-5 py-7 sm:px-8">
        <nav aria-label="Seções do portal" className="flex flex-wrap gap-2">
          {secoes.map((item) => (
            <Link key={item} href={`${caminho}/${item}`} prefetch={false} aria-current={secao === item ? "page" : undefined}
              className={`rounded-lg border px-4 py-2 text-sm font-semibold ${secao === item ? "border-primario bg-primario text-white" : "border-borda bg-white text-primario hover:border-primario"}`}>
              {transparencia.secoes[item]}
            </Link>
          ))}
        </nav>
        {children}
      </div>
    </main>
  );
}
