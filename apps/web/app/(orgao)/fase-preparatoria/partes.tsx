import type { ReactNode } from "react";
import { planejamento } from "@contratacao/domain";
import { CampoControle, campoControle, linkControle } from "@/components/campos-controle";
import { Selo } from "@/components/ui";
import { INCISOS_JUSTIFICAVEIS, campoJustificativa, type CampoDocumento } from "@/lib/fase-preparatoria";

type Tom = "neutro" | "primario" | "sucesso" | "alerta" | "erro";

export const situacaoEtapa: Record<planejamento.SituacaoEtapa, { rotulo: string; tom: Tom }> = {
  bloqueada: { rotulo: "Aguardando etapa anterior", tom: "neutro" },
  nao_iniciada: { rotulo: "A iniciar", tom: "primario" },
  em_andamento: { rotulo: "Com pendências", tom: "alerta" },
  desatualizada: { rotulo: "Desatualizada", tom: "alerta" },
  concluida: { rotulo: "Concluída", tom: "sucesso" },
};

export function SeloEtapa({ situacao }: { situacao: planejamento.SituacaoEtapa }) {
  const { rotulo, tom } = situacaoEtapa[situacao];
  return <Selo tom={tom}>{rotulo}</Selo>;
}

export function Pendencias({ bloqueios, avisos }: { bloqueios: planejamento.Pendencia[]; avisos: planejamento.Pendencia[] }) {
  if (!bloqueios.length && !avisos.length) return null;
  return (
    <ul className="divide-y divide-borda border-b border-borda">
      {[...bloqueios, ...avisos].map((p, i) => (
        <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-5 py-3 text-sm">
          <Selo tom={p.bloqueante ? "erro" : "alerta"}>{p.bloqueante ? "Bloqueante" : "Atenção"}</Selo>
          <span className="min-w-0 flex-1 basis-64">{p.mensagem}</span>
          {p.fundamento && <span className="basis-full text-xs text-texto-suave">Fundamento: {p.fundamento}</span>}
        </li>
      ))}
    </ul>
  );
}

export function Secoes({ secoes }: { secoes: planejamento.SecaoDocumento[] }) {
  return (
    <div className="divide-y divide-borda border-b border-borda">
      {secoes.map((secao) => (
        <details key={secao.id} className="px-5 py-3 text-sm">
          <summary className="cursor-pointer font-medium">
            {secao.id} — {secao.titulo}
            {secao.justificada && <span className="ml-2 align-middle"><Selo tom="neutro">Não contemplado, com justificativa</Selo></span>}
            {secao.pendente && <span className="ml-2 align-middle"><Selo tom={secao.obrigatoria ? "erro" : "alerta"}>Sem conteúdo</Selo></span>}
          </summary>
          <p className="mt-2 whitespace-pre-wrap text-texto-suave">{secao.texto}</p>
        </details>
      ))}
    </div>
  );
}

export function CamposDocumento({ campos, valores }: { campos: readonly CampoDocumento[]; valores: Record<string, string> }) {
  return (
    <>
      {campos.map((c) => {
        // Art. 18, §2º: inciso não obrigatório do ETP aceita justificativa no lugar do texto.
        const justificavel = c.inciso !== undefined && INCISOS_JUSTIFICAVEIS.includes(c.inciso);
        return (
          <div key={c.nome} className={c.curto ? undefined : "space-y-2 sm:col-span-2"}>
            <CampoControle rotulo={`${c.inciso ? `${c.inciso} — ` : ""}${c.obrigatorio ? `${c.rotulo} (obrigatório)` : c.rotulo}`} dica={c.dica} amplo={!c.curto}>
              {c.curto
                ? <input name={c.nome} maxLength={200} required={c.obrigatorio} defaultValue={valores[c.nome]} className={campoControle} />
                : <textarea name={c.nome} rows={3} maxLength={6000} defaultValue={valores[c.nome]} className={campoControle} />}
            </CampoControle>
            {justificavel && (
              <CampoControle rotulo={`Justificativa de não contemplação do inciso ${c.inciso}`} dica="Preencha só se o campo acima ficar em branco (art. 18, §2º)." amplo>
                <input name={campoJustificativa(c.inciso!)} maxLength={2000} defaultValue={valores[campoJustificativa(c.inciso!)]} className={campoControle} />
              </CampoControle>
            )}
          </div>
        );
      })}
    </>
  );
}

export function LinkBaixar({ processoId, tipo, formato, children }: { processoId: string; tipo: "etp" | "tr" | "edital"; formato?: "docx"; children: ReactNode }) {
  const consulta = formato ? `?formato=${formato}` : "";
  return <a href={`/api/fase-preparatoria/${processoId}/${tipo}${consulta}`} download className={`text-sm ${linkControle}`}>{children}</a>;
}
