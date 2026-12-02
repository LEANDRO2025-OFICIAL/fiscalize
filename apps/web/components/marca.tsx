/** Marca do Fiscalize: só o nome, em serifa, sem símbolo (mesma linha da família LS). */
export function MarcaFiscalize({ claro = false, subtitulo }: { claro?: boolean; subtitulo?: string }) {
  return (
    <span className="inline-flex flex-col leading-tight">
      <span className={`font-serif text-[1.375rem] font-semibold tracking-[-0.015em] ${claro ? "text-white" : "text-texto"}`}>Fiscalize</span>
      {subtitulo && <span className={`mt-0.5 text-xs ${claro ? "text-slate-400" : "text-texto-suave"}`}>{subtitulo}</span>}
    </span>
  );
}
