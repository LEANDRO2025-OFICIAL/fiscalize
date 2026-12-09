import { FONTES, REGRAS, VERSAO_BASE } from "@contratacao/esfinge";
import { Cabecalho, Cartao } from "@/components/ui";
import { formatarData } from "@/lib/formatar";
import { CorretorEsfinge } from "./corretor";

export const metadata = { title: "Corretor do e-Sfinge" };

export default function PaginaEsfinge() {
  const impeditivas = REGRAS.filter((r) => r.severidade === "impeditiva").length;
  return (
    <>
      <Cabecalho
        titulo="Corretor do e-Sfinge"
        descricao={`Cole o retorno do TCE-MS ou envie o arquivo: o sistema aponta a regra, o que ela exige e como corrigir. Base: ${REGRAS.length} regras de consistência (${impeditivas} impeditivas) do manual oficial.`}
      />
      <div className="space-y-5">
        <CorretorEsfinge />
        <Cartao titulo="Fontes oficiais desta base">
          <ul className="divide-y divide-borda text-sm">
            {FONTES.map((f) => (
              <li key={f.id} className="px-5 py-3">
                <a href={f.url} target="_blank" rel="noopener noreferrer" className="font-medium text-primario hover:underline">
                  {f.numero ?? f.titulo}
                </a>
                <span className="text-texto-suave"> · {formatarData(f.data)}{f.publicacao ? ` · ${f.publicacao}` : ""}</span>
                {f.numero && <p className="text-texto-suave">{f.titulo}</p>}
              </li>
            ))}
          </ul>
          <p className="border-t border-borda px-5 py-3 text-xs text-texto-suave">
            Versão da base: {VERSAO_BASE.id}, conferida em {formatarData(VERSAO_BASE.geradaEm)}. O texto colado é analisado no seu navegador e não é gravado.
          </p>
        </Cartao>
      </div>
    </>
  );
}
