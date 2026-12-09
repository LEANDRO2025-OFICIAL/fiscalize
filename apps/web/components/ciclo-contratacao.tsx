import Link from "next/link";
import type { EloCiclo } from "@/lib/ciclo";

/**
 * Faixa "Ciclo da contratação": item do PCA → fase preparatória → licitação → contrato → medições.
 * Server Component, sem estado nem script: só links para os elos que existem.
 */
export function CicloContratacao({ elos }: { elos: EloCiclo[] | null }) {
  if (!elos) return null;
  return (
    <nav aria-label="Ciclo da contratação" className="mb-5 rounded-card border border-borda bg-superficie shadow-card">
      <h2 className="border-b border-borda px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-texto-suave">Ciclo da contratação</h2>
      <ol className="grid divide-y divide-borda sm:grid-cols-5 sm:divide-x sm:divide-y-0">
        {elos.map((elo, i) => (
          <li key={elo.chave} aria-current={elo.atual ? "step" : undefined} className={`px-4 py-3 ${elo.atual ? "bg-primario-suave" : ""}`}>
            <p className="text-xs font-semibold text-texto-suave">{i + 1}. {elo.rotulo}{elo.atual && <span className="font-normal"> · você está aqui</span>}</p>
            <p className="mt-1 break-words text-sm">
              {elo.href
                ? <Link href={elo.href} className="font-semibold text-primario hover:underline">{elo.texto}</Link>
                : <span className={elo.existe ? "font-semibold text-texto" : "text-texto-suave"}>{elo.texto}</span>}
            </p>
          </li>
        ))}
      </ol>
    </nav>
  );
}
