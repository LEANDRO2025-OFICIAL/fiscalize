export function BaixarRelatorioGerencial({ competenciaInicial }: { competenciaInicial: string }) {
  return (
    <form action="/api/relatorio-gerencial" method="get" className="flex flex-wrap items-end gap-2">
      <label className="grid gap-1 text-xs font-medium text-texto-suave">
        Competência
        <input type="month" name="competencia" defaultValue={competenciaInicial} min="0001-01" max="9999-12" required className="rounded-lg border border-borda px-3 py-2 text-sm text-texto" />
      </label>
      <button type="submit" name="formato" value="docx" className="rounded-lg bg-marinho px-4 py-2 text-sm font-semibold text-white hover:bg-marinho-2">
        Relatório gerencial (Word)
      </button>
    </form>
  );
}
