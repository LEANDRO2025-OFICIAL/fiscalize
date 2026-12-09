import type { Modulo, Severidade } from "./tipos";

/** Linha da tabela do capítulo 13 do manual, como publicada. */
export interface RegraManual {
  codigo: string;
  modulo: Modulo;
  fase: string;
  descricao: string;
  condicao: string;
  severidade: Severidade;
  pagina: number;
}

const SECOES: [RegExp, Modulo][] = [
  [/^13\.1\s+PLANEJAMENTO\s*$/, "Planejamento"],
  [/^13\.2\s+EXECU[ÇC][ÃA]O OR[ÇC]AMENT[ÁA]RIA\s*$/, "Execução Orçamentária"],
  [/^13\.3\s+ATOS JUR[ÍI]DICOS\s*$/, "Atos Jurídicos"],
  [/^13\.4\s+ATOS DE PESSOAL\s*$/, "Atos de Pessoal"],
  [/^13\.5\s+REGISTROS CONT[ÁA]BEIS\s*$/, "Registros Contábeis"],
  [/^13\.6\s+GEST[ÃA]O FISCAL\s*$/, "Gestão Fiscal"],
  [/^13\.7\s+TRIBUT[ÁA]RIO\s*$/, "Tributário"],
  [/^13\.8\s+RATIFICA[ÇC][ÃA]O\s*$/, "Ratificação"],
];
const FIM = /^14\.\s+HIST[ÓO]RICO/;
const RUIDO = /^(Manual do Sistema de Fiscaliza|Vers[ãa]o .*Exerc[íi]cio|\d{1,3}\/\d{3}\s*$)/;
const SEV = /\s*(Impeditivo|Impeditiva|Alerta|Depende dos dados)\s*$/;
const COD = /\b(CON|RNE)\s?(\d{3})\s*-\s*/g;
const INICIO_CONDICAO = /\s(Caso\b|Valor 1\s?:|Valida[çc][ãa]o executada|Para cada\b|Quando\b|Se (?:o|a|os|as|houver|existir|não)\b)/;

const limpa = (s: string) => s.replace(/\s+/g, " ").trim();

export function extrairRegras(texto: string): RegraManual[] {
  const linhas = texto.split(/\r?\n/);
  const regras: RegraManual[] = [];
  let modulo: Modulo | null = null;
  let naTabela = false;
  let pagina = 0;
  let buf: string[] = [];
  let paginaInicio = 0;

  const fechar = (sev: string) => {
    const bloco = limpa(buf.join(" "));
    buf = [];
    if (!modulo) return;
    const achados = [...bloco.matchAll(COD)];
    if (!achados.length) return;
    // Sobra de condição que atravessou a página: texto antes do código que termina em ponto.
    const antes = limpa(bloco.slice(0, achados[0]!.index));
    let fase = antes;
    const corte = antes.lastIndexOf(". ");
    if (corte >= 0 && regras.length) {
      const anterior = regras[regras.length - 1]!;
      anterior.condicao = limpa(`${anterior.condicao} ${antes.slice(0, corte + 1)}`);
      fase = limpa(antes.slice(corte + 2));
    }
    achados.forEach((m, i) => {
      const fim = i + 1 < achados.length ? achados[i + 1]!.index : bloco.length;
      const resto = bloco.slice(m.index! + m[0].length, fim);
      const c = INICIO_CONDICAO.exec(" " + resto);
      const descricao = limpa(c ? resto.slice(0, Math.max(0, c.index - 1)) : resto);
      const condicao = limpa(c ? resto.slice(Math.max(0, c.index - 1)) : "");
      const codigo = `${m[1]}${m[2]}`;
      if (regras.some((r) => r.codigo === codigo)) return; // primeira ocorrência vale
      const ultimo = i === achados.length - 1;
      regras.push({
        codigo, modulo: modulo!, fase: i === 0 ? fase : "", descricao, condicao,
        severidade: !ultimo || /^Depende/i.test(sev) ? "nao_informada" : /^Impeditiv/i.test(sev) ? "impeditiva" : "nao_impeditiva",
        pagina: paginaInicio,
      });
    });
  };

  for (const bruta of linhas) {
    const pg = /^=== PAGINA (\d+) ===/.exec(bruta);
    if (pg) { pagina = Number(pg[1]); continue; }
    const l = bruta.trimEnd();
    if (FIM.test(l.trim()) && modulo) break;
    const sec = SECOES.find(([re]) => re.test(l.trim()));
    if (sec) { modulo = sec[1]; naTabela = false; buf = []; continue; }
    if (!modulo || !l.trim() || RUIDO.test(l.trim())) continue;
    if (/^Hist[óo]rico das Altera/.test(l.trim())) { naTabela = false; buf = []; continue; }
    if (/^Fase\/Assunto\b/.test(l.trim())) { naTabela = true; buf = []; continue; }
    if (!naTabela) continue;
    if (!buf.length) paginaInicio = pagina;
    const s = SEV.exec(l);
    if (s) { buf.push(l.slice(0, s.index)); fechar(s[1]!); } else buf.push(l);
  }
  return regras;
}
