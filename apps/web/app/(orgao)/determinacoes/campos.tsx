import type { recomendacoesControle } from "@contratacao/db/schema";
import { CampoControle, campoControle } from "@/components/campos-controle";

type Recomendacao = typeof recomendacoesControle.$inferSelect;

export const rotulosOrigem: Record<Recomendacao["origem"], string> = {
  TCU: "TCU", TCE: "TCE", CGU: "CGU", auditoria_interna: "Auditoria interna",
};

export const rotulosSituacao: Record<Recomendacao["situacao"], string> = {
  aberta: "Aberta", em_tratativa: "Em tratativa", atendida: "Atendida", vencida: "Vencida",
};

export function situacaoAtual({ situacao, prazo }: Pick<Recomendacao, "situacao" | "prazo">) {
  const hoje = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
  return situacao !== "atendida" && prazo < hoje ? "vencida" : situacao;
}

export function CamposAcompanhamento({ responsaveis, recomendacao }: {
  responsaveis: { id: string; nome: string }[];
  recomendacao?: Recomendacao;
}) {
  return (
    <>
      <CampoControle rotulo="Responsável">
        <select name="responsavelId" required defaultValue={recomendacao?.responsavelId ?? ""} className={campoControle}>
          <option value="" disabled>Selecione um responsável</option>
          {responsaveis.map((pessoa) => <option key={pessoa.id} value={pessoa.id}>{pessoa.nome}</option>)}
        </select>
      </CampoControle>
      <CampoControle rotulo="Prazo">
        <input name="prazo" type="date" required defaultValue={recomendacao?.prazo} className={campoControle} />
      </CampoControle>
    </>
  );
}
