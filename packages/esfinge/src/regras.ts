import explicacoes from "./explicacoes.json";
import type { RegraManual } from "./extrator";
import { FONTE_REGRAS, REGRAS_MANUAL } from "./regras-manual.gerado";
import type { RegraErro } from "./tipos";

// Explicação em português claro e passos de correção, escritos sobre o texto
// oficial de cada regra (descrição + condição). Revisar ao trocar a versão do manual.
type Explicacao = { significado: string; comoCorrigir: string[] };
const EXPLICACOES = explicacoes as Record<string, Explicacao>;

const PASSOS_PADRAO = [
  "Abra no sistema de origem o registro da fase indicada e confira o ponto que a regra testa.",
  "Corrija o dado na origem para que a condição descrita deixe de ocorrer.",
  "Gere o pacote de novo e reenvie; antes de ratificar, confira se o apontamento saiu.",
];

// Dispositivos de base aplicáveis a toda regra de consistência.
const BASE = ["R225-2-XII", "R225-2-XIII", "R225-14-1", "R225-14-2", "R225-16"];

function montar(r: RegraManual): RegraErro {
  const ex = EXPLICACOES[r.codigo];
  return {
    codigo: r.codigo,
    modulo: r.modulo,
    fase: r.fase,
    descricaoOficial: r.descricao,
    condicaoOficial: r.condicao,
    significado: ex?.significado ?? (r.condicao ? `O sistema acusa este erro quando: ${r.condicao}` : r.descricao),
    severidade: r.severidade,
    fonteId: FONTE_REGRAS,
    localNaFonte: `Capítulo 13 (Regras de Consistências), p. ${r.pagina}`,
    dispositivos: BASE,
    comoCorrigir: ex?.comoCorrigir ?? PASSOS_PADRAO,
    origem: "manual",
  };
}

export const REGRAS: RegraErro[] = REGRAS_MANUAL.map(montar);
