"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

export interface ItemSino {
  nivel: "critico" | "atencao";
  titulo: string;
  href: string;
}

// Painel do sino. Recebe do servidor a contagem e os primeiros itens; não busca nada no cliente.
export function SinoAlertas({ criticos, total, itens }: { criticos: number; total: number; itens: ItemSino[] }) {
  const [aberto, setAberto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const painel = useId();
  const badge = criticos > 0 ? criticos : total;

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => { if (!raiz.current?.contains(e.target as Node)) setAberto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") setAberto(false); };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("mousedown", fora); document.removeEventListener("keydown", tecla); };
  }, [aberto]);

  return (
    <div ref={raiz} className="relative">
      <button
        type="button"
        aria-expanded={aberto}
        aria-controls={painel}
        aria-label={`Alertas, ${criticos} ${criticos === 1 ? "crítico" : "críticos"}`}
        onClick={() => setAberto((v) => !v)}
        className="relative grid size-9 place-items-center rounded-lg border border-borda-forte hover:bg-slate-50"
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" />
        </svg>
        {badge > 0 && (
          <span className={`absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full px-1 text-[11px] font-semibold leading-5 text-white ${criticos > 0 ? "bg-erro" : "bg-alerta"}`} aria-hidden>
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </button>
      {aberto && (
        <div id={painel} role="region" aria-label="Painel de alertas" className="absolute right-0 top-11 z-20 w-96 max-w-[90vw] rounded-card border border-borda bg-superficie shadow-card">
          <p className="border-b border-borda px-4 py-3 text-sm font-semibold">
            {total === 0 ? "Nenhum alerta" : `${criticos} ${criticos === 1 ? "crítico" : "críticos"} de ${total}`}
          </p>
          {itens.length > 0 && (
            <ul className="max-h-96 divide-y divide-borda overflow-y-auto">
              {itens.map((a, i) => (
                <li key={i}>
                  <Link href={a.href} onClick={() => setAberto(false)} className="flex gap-2 px-4 py-2.5 text-sm hover:bg-slate-50">
                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${a.nivel === "critico" ? "bg-erro" : "bg-alerta"}`} aria-hidden />
                    <span><span className="sr-only">{a.nivel === "critico" ? "Crítico: " : "Atenção: "}</span>{a.titulo}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/alertas" onClick={() => setAberto(false)} className="block border-t border-borda px-4 py-2.5 text-center text-sm font-semibold text-primario hover:bg-slate-50">Ver todos</Link>
        </div>
      )}
    </div>
  );
}
