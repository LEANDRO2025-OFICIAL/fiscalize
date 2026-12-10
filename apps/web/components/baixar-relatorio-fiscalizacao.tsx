import { Cartao } from "@/components/ui";
import { hojeISO } from "@contratacao/domain/src/hoje";

export function BaixarRelatorioFiscalizacao({ contratoId, competenciaInicial }: { contratoId: string; competenciaInicial: string | undefined }) {
  const competencia = competenciaInicial?.slice(0, 7) ?? hojeISO().slice(0, 7);

  return (
    <Cartao titulo="Relatório mensal de fiscalização" className="mt-6">
      <form action={`/api/contratos/${contratoId}/relatorio-fiscalizacao`} method="get" className="space-y-3 px-5 py-4">
        <p className="text-sm text-texto-suave">Minuta para conferência. Revise e complete o relatório antes de assinar.</p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm font-medium">
            Competência
            <input
              type="month"
              name="competencia"
              defaultValue={competencia}
              min="0001-01"
              max="9999-12"
              required
              className="rounded-lg border border-borda px-3 py-2 text-sm"
            />
          </label>
          <button type="submit" name="formato" value="md" className="rounded-lg border border-borda px-4 py-2 text-sm font-semibold hover:bg-slate-50">
            Baixar Markdown
          </button>
          <button type="submit" name="formato" value="docx" className="rounded-lg bg-marinho px-4 py-2 text-sm font-semibold text-white hover:bg-marinho-2">
            Baixar Word
          </button>
        </div>
      </form>
    </Cartao>
  );
}
