"use client";

import { useEffect, useRef } from "react";

// Campo de busca do topo. A tecla "/" foca o campo quando não se está digitando em outro.
export function BuscaGlobal({ valorInicial = "" }: { valorInicial?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const alvo = e.target as HTMLElement | null;
      if (alvo && (alvo.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(alvo.tagName))) return;
      e.preventDefault();
      ref.current?.focus();
      ref.current?.select();
    }
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, []);
  return (
    <form action="/busca" method="get" role="search" className="relative">
      <input
        ref={ref}
        type="search"
        name="q"
        defaultValue={valorInicial}
        minLength={2}
        maxLength={80}
        required
        autoComplete="off"
        aria-label="Buscar contratos, licitações, determinações e demais registros (atalho: barra)"
        aria-keyshortcuts="/"
        placeholder="Buscar ( / )"
        className="w-44 rounded-lg border border-borda-forte bg-white px-3 py-1.5 text-sm placeholder:text-texto-suave focus:w-64 lg:w-64 lg:focus:w-80"
      />
    </form>
  );
}
