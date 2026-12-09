import { DISPOSITIVOS, FONTES } from "./fontes";
import { lerOcorrencias, type Ocorrencia } from "./leitor";
import { REGRAS } from "./regras";
import type { Dispositivo, Fonte, RegraErro } from "./tipos";

export const AVISO =
  "Diagnóstico de apoio montado sobre o manual e as resoluções do TCE-MS indicados em cada item. " +
  "A responsabilidade pela remessa continua do jurisdicionado (Res. TCE-MS 225/2024, art. 18).";

export interface ItemDiagnostico {
  codigo: string;
  ocorrencias: Ocorrencia[];
  regra?: RegraErro;
  fonte?: Fonte;
  dispositivos: Dispositivo[];
  efeito: string;
}

export interface Diagnostico {
  itens: ItemDiagnostico[];
  naoReconhecidos: string[];
  impeditivas: number;
  naoImpeditivas: number;
  totalOcorrencias: number;
  aviso: string;
}

const porCodigo = new Map(REGRAS.map((r) => [r.codigo, r]));
const fontePorId = new Map(FONTES.map((f) => [f.id, f]));
const dispPorId = new Map(DISPOSITIVOS.map((x) => [x.id, x]));

export const buscarRegra = (codigo: string): RegraErro | undefined => porCodigo.get(codigo.toUpperCase().replace(/\s|-/g, ""));
export const buscarFonte = (id: string): Fonte | undefined => fontePorId.get(id);

function efeitoDa(regra: RegraErro | undefined): [string, string[]] {
  if (!regra) return ["Código não está na base. Confira o texto da regra no capítulo 13 do manual vigente.", []];
  if (regra.severidade === "impeditiva")
    return ["Impeditiva: o pacote não é aceito, não recebe código de registro e precisa ser corrigido e reenviado.", ["R225-14-1"]];
  if (regra.severidade === "nao_impeditiva")
    return ["Não impeditiva (alerta): o pacote é aceito, mas o alerta fica no TCE Digital e deve ser tratado.", ["R225-14-2"]];
  return ["O manual não informa a severidade desta regra; trate como possível impeditiva até confirmar.", ["R225-2-XIII"]];
}

export function diagnosticar(conteudo: string): Diagnostico {
  const ocorrencias = lerOcorrencias(conteudo);
  const grupos = new Map<string, Ocorrencia[]>();
  for (const o of ocorrencias) grupos.set(o.codigo, [...(grupos.get(o.codigo) ?? []), o]);
  const itens: ItemDiagnostico[] = [];
  const naoReconhecidos: string[] = [];
  for (const [codigo, ocs] of grupos) {
    const regra = porCodigo.get(codigo);
    if (!regra) naoReconhecidos.push(codigo);
    const [efeito, efeitoDisp] = efeitoDa(regra);
    const ids = [...new Set([...(regra?.dispositivos ?? []), ...efeitoDisp])];
    itens.push({
      codigo,
      ocorrencias: ocs,
      ...(regra ? { regra } : {}),
      ...(regra && fontePorId.get(regra.fonteId) ? { fonte: fontePorId.get(regra.fonteId)! } : {}),
      dispositivos: ids.map((id) => dispPorId.get(id)).filter((x): x is Dispositivo => !!x),
      efeito,
    });
  }
  const peso = (i: ItemDiagnostico) => (i.regra?.severidade === "impeditiva" ? 0 : !i.regra ? 1 : i.regra.severidade === "nao_informada" ? 2 : 3);
  itens.sort((a, b) => peso(a) - peso(b) || b.ocorrencias.length - a.ocorrencias.length || a.codigo.localeCompare(b.codigo));
  return {
    itens,
    naoReconhecidos,
    impeditivas: itens.filter((i) => i.regra?.severidade === "impeditiva").length,
    naoImpeditivas: itens.filter((i) => i.regra?.severidade === "nao_impeditiva").length,
    totalOcorrencias: ocorrencias.length,
    aviso: AVISO,
  };
}

/** Relatório por ente (UG/município): quantas ocorrências e de que regras. Pensado para o tribunal. */
export interface LinhaEnte { ente: string; ocorrencias: number; impeditivas: number; codigos: string[] }

export function relatorioPorEnte(conteudo: string): LinhaEnte[] {
  const mapa = new Map<string, LinhaEnte>();
  for (const o of lerOcorrencias(conteudo)) {
    const ente = o.ente ?? "Ente não identificado";
    const l = mapa.get(ente) ?? { ente, ocorrencias: 0, impeditivas: 0, codigos: [] };
    l.ocorrencias++;
    if (porCodigo.get(o.codigo)?.severidade === "impeditiva") l.impeditivas++;
    if (!l.codigos.includes(o.codigo)) l.codigos.push(o.codigo);
    mapa.set(ente, l);
  }
  return [...mapa.values()].sort((a, b) => b.impeditivas - a.impeditivas || b.ocorrencias - a.ocorrencias);
}
