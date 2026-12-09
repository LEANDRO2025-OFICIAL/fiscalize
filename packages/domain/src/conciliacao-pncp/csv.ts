import { dataValida } from "./datas";
import type { CampoErp, ErroCsv, Modalidade, RegistroErp } from "./tipos";

export function normalizarTexto(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const ALIASES: Record<CampoErp, string[]> = {
  numeroContrato: ["numero contrato", "numero do contrato", "n contrato", "no contrato", "num contrato", "contrato", "numero", "nr contrato"],
  ano: ["ano", "ano contrato", "ano do contrato", "exercicio"],
  cnpjFornecedor: ["cnpj", "cnpj fornecedor", "cnpj do fornecedor", "cpf cnpj", "cnpj contratado"],
  fornecedor: ["fornecedor", "razao social", "nome fornecedor", "nome do fornecedor", "contratado"],
  objeto: ["objeto", "objeto do contrato", "descricao", "descricao do objeto"],
  valor: ["valor", "valor global", "valor total", "valor do contrato", "valor contrato"],
  dataAssinatura: ["data assinatura", "data da assinatura", "assinatura", "dt assinatura", "data de assinatura"],
  modalidade: ["modalidade", "tipo contratacao", "tipo de contratacao", "forma de contratacao", "tipo"],
};

const OBRIGATORIOS: CampoErp[] = ["numeroContrato", "cnpjFornecedor", "valor", "dataAssinatura"];

export function parseValorBr(bruto: string): number | null {
  let s = bruto.replace(/R\$/gi, "").replace(/\s/g, "");
  if (!/^-?[\d.,]+$/.test(s) || !/\d/.test(s)) return null;
  const virgula = s.lastIndexOf(",");
  const ponto = s.lastIndexOf(".");
  if (virgula >= 0 && ponto >= 0) {
    if (virgula > ponto) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (virgula >= 0) {
    if ((s.match(/,/g) ?? []).length > 1) return null;
    s = s.replace(",", ".");
  } else if (ponto >= 0) {
    if ((s.match(/\./g) ?? []).length > 1 || /^-?\d{1,3}\.\d{3}$/.test(s)) s = s.replace(/\./g, "");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function parseDataFlex(bruto: string): string | null {
  const s = bruto.trim();
  let m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  let a: number, mes: number, d: number;
  if (m) {
    d = Number(m[1]);
    mes = Number(m[2]);
    a = Number(m[3]);
  } else {
    m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/.exec(s);
    if (!m) return null;
    a = Number(m[1]);
    mes = Number(m[2]);
    d = Number(m[3]);
  }
  if (!dataValida(a, mes, d)) return null;
  return `${String(a).padStart(4, "0")}-${String(mes).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function parseModalidade(bruto: string): Modalidade {
  const t = normalizarTexto(bruto);
  if (/dispensa|inexigib|direta/.test(t)) return "contratacao_direta";
  if (/licit|pregao|concorrencia/.test(t)) return "licitacao";
  return "outro";
}

interface Linha {
  numero: number;
  celulas: string[];
}

function tokenizar(texto: string): { linhas: Linha[]; erro?: ErroCsv } {
  const t = texto.replace(/^﻿/, "");
  const primeira = t.split(/\r?\n/, 1)[0] ?? "";
  let pv = 0;
  let vi = 0;
  let aspas = false;
  for (const c of primeira) {
    if (c === '"') aspas = !aspas;
    else if (!aspas && c === ";") pv++;
    else if (!aspas && c === ",") vi++;
  }
  const sep = pv >= vi && pv > 0 ? ";" : ",";
  const linhas: Linha[] = [];
  let cel = "";
  let atual: string[] = [];
  let emAspas = false;
  let aposAspas = false;
  let nLinha = 1;
  let inicio = 1;
  const fecharLinha = () => {
    atual.push(cel);
    cel = "";
    if (atual.some((c) => c.trim() !== "")) linhas.push({ numero: inicio, celulas: atual });
    atual = [];
  };
  for (let i = 0; i < t.length; i++) {
    const c = t[i] as string;
    if (emAspas) {
      if (c === '"') {
        if (t[i + 1] === '"') {
          cel += '"';
          i++;
        } else {
          emAspas = false;
          aposAspas = true;
        }
      } else {
        if (c === "\n") nLinha++;
        cel += c;
      }
    } else if (c === sep) {
      atual.push(cel);
      cel = "";
      aposAspas = false;
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      fecharLinha();
      aposAspas = false;
      nLinha++;
      inicio = nLinha;
    } else if (c === '"' && !aposAspas && cel.trim() === "") {
      emAspas = true;
    } else if (c === '"' || (aposAspas && c.trim() !== "")) {
      return { linhas, erro: { linha: inicio, motivo: "Aspas em posição inválida." } };
    } else cel += c;
  }
  if (emAspas) return { linhas, erro: { linha: inicio, motivo: "Campo entre aspas sem fechamento." } };
  if (cel !== "" || atual.length > 0) fecharLinha();
  return { linhas };
}

export function parseCsvErp(
  texto: string,
  mapeamento?: Partial<Record<CampoErp, string>>,
): { registros: RegistroErp[]; erros: ErroCsv[] } {
  const registros: RegistroErp[] = [];
  const erros: ErroCsv[] = [];
  const { linhas, erro } = tokenizar(texto);
  if (erro) return { registros, erros: [erro] };
  const cab = linhas[0];
  if (!cab) return { registros, erros: [{ linha: 1, motivo: "Arquivo vazio ou sem cabeçalho." }] };

  const heads = cab.celulas.map(normalizarTexto);
  const idx: Partial<Record<CampoErp, number>> = {};
  for (const campo of Object.keys(ALIASES) as CampoErp[]) {
    const custom = mapeamento?.[campo];
    if (custom !== undefined) {
      const i = heads.indexOf(normalizarTexto(custom));
      if (i >= 0) idx[campo] = i;
      continue;
    }
    for (const alias of ALIASES[campo]) {
      const i = heads.indexOf(alias);
      if (i >= 0) {
        idx[campo] = i;
        break;
      }
    }
  }
  const faltando = OBRIGATORIOS.filter((c) => idx[c] === undefined);
  if (faltando.length > 0) {
    return { registros, erros: [{ linha: cab.numero, motivo: `Colunas obrigatórias não encontradas no cabeçalho: ${faltando.join(", ")}.` }] };
  }
  const get = (l: Linha, c: CampoErp): string => {
    const i = idx[c];
    return i === undefined ? "" : (l.celulas[i] ?? "").trim();
  };

  for (const l of linhas.slice(1)) {
    if (l.celulas.length !== cab.celulas.length) {
      erros.push({ linha: l.numero, motivo: "Quantidade de colunas diferente do cabeçalho." });
      continue;
    }
    const problemas: string[] = [];
    const numeroContrato = get(l, "numeroContrato");
    if (!numeroContrato) problemas.push("número do contrato vazio");
    const cnpj = get(l, "cnpjFornecedor").replace(/\D/g, "");
    if (cnpj.length !== 14) problemas.push("CNPJ deve ter 14 dígitos");
    const valor = parseValorBr(get(l, "valor"));
    if (valor === null) problemas.push(`valor inválido "${get(l, "valor")}"`);
    const data = parseDataFlex(get(l, "dataAssinatura"));
    if (data === null) problemas.push(`data de assinatura inválida "${get(l, "dataAssinatura")}"`);
    let ano = Number(get(l, "ano"));
    if (!Number.isInteger(ano) || ano < 1900) {
      const mAno = /(?:^|[^\d])(\d{4})$/.exec(numeroContrato);
      ano = mAno ? Number(mAno[1]) : data ? Number(data.slice(0, 4)) : Number.NaN;
    }
    if (Number.isNaN(ano)) problemas.push("ano não identificado");
    if (problemas.length > 0 || valor === null || data === null) {
      erros.push({ linha: l.numero, motivo: problemas.join("; ") });
      continue;
    }
    const fornecedor = get(l, "fornecedor");
    registros.push({
      numeroContrato,
      ano,
      cnpjFornecedor: cnpj,
      ...(fornecedor ? { fornecedor } : {}),
      objeto: get(l, "objeto"),
      valor,
      dataAssinatura: data,
      modalidade: parseModalidade(get(l, "modalidade")),
    });
  }
  return { registros, erros };
}
