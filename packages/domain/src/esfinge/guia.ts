import { ETAPAS_FLUXO, PERGUNTAS, type EtapaFluxo, type Papel, type PerguntaFluxo } from "./base";
import { AVISO_DIAGNOSTICO } from "./diagnostico";

export interface GuiaFluxo {
  papel: Papel;
  perguntas: PerguntaFluxo[];
  etapas: (EtapaFluxo & { suaEtapa: boolean })[];
  aviso: string;
}

export function guiaFluxo(papel: Papel): GuiaFluxo {
  return {
    papel,
    perguntas: PERGUNTAS.filter((q) => q.papeis.includes(papel)),
    etapas: ETAPAS_FLUXO.map((e) => ({ ...e, suaEtapa: e.papeis.includes(papel) })),
    aviso: AVISO_DIAGNOSTICO,
  };
}
