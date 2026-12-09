import { normalizarTexto } from "./csv";
import { diasUteisEntre, prazoLimitePncp } from "./datas";
import type {
  Casado,
  Divergencia,
  ForaDoPrazo,
  OpcoesConciliacao,
  RegistroErp,
  RegistroPncp,
  ResultadoConciliacao,
  Severidade,
  SoNoErp,
  TipoCasamento,
} from "./tipos";

export const FUNDAMENTO = "Lei 14.133/2021, art. 94 (divulgação no PNCP: 20 dias úteis para licitação e 10 dias úteis para contratação direta, contados da assinatura)";
export const NOTA = "Requer revisão humana. Os itens abaixo são divergências e sinais para revisão, não conclusão jurídica.";

const STOPWORDS = new Set(["de", "da", "do", "das", "dos", "para", "com", "por", "em", "no", "na", "nos", "nas", "ao", "aos", "as", "os", "um", "uma", "e", "ou", "a", "o"]);

export function normalizarCnpj(s: string): string {
  return s.replace(/\D/g, "");
}

export function normalizarNumero(numero: string, ano: number): string {
  const grupos = numero.match(/\d+/g) ?? [];
  const sa = String(ano);
  const sem = grupos.length > 1 ? grupos.filter((g) => g !== sa) : grupos;
  const base = (sem.length > 0 ? sem : grupos).join("").replace(/^0+(?=\d)/, "");
  return `${base}/${sa}`;
}

function tokens(s: string): Set<string> {
  return new Set(normalizarTexto(s).split(" ").filter((t) => t.length > 2 && !STOPWORDS.has(t)));
}

export function similaridadeObjeto(a: string, b: string): number {
  const ta = tokens(a);
  const tb = tokens(b);
  if (ta.size === 0 && tb.size === 0) return 1;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;
  const uniao = ta.size + tb.size - inter;
  return uniao === 0 ? 1 : inter / uniao;
}

const brl = (n: number) => `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function dif(
  campo: Divergencia["campo"],
  erp: string,
  pncp: string,
  severidade: Severidade,
  rotulo: string,
): Divergencia {
  return { campo, erp, pncp, severidade, mensagem: `Divergência de ${rotulo}: ERP "${erp}" × PNCP "${pncp}". Sinal para revisão.` };
}

function compararCampos(
  e: RegistroErp,
  p: RegistroPncp,
  tol: number,
  limiar: number,
  tipo: TipoCasamento,
): Divergencia[] {
  const out: Divergencia[] = [];
  if (tipo === "casado_por_aproximacao" && normalizarNumero(e.numeroContrato, e.ano) !== normalizarNumero(p.numeroContratoEmpenho, p.anoContrato)) {
    out.push(dif("numero", e.numeroContrato, p.numeroContratoEmpenho, "media", "número do contrato"));
  }
  if (e.ano !== p.anoContrato) out.push(dif("ano", String(e.ano), String(p.anoContrato), "media", "ano do contrato"));
  if (normalizarCnpj(e.cnpjFornecedor) !== normalizarCnpj(p.niFornecedor)) {
    out.push(dif("cnpj", e.cnpjFornecedor, p.niFornecedor, "alta", "CNPJ do fornecedor"));
  }
  const base = Math.abs(e.valor);
  const desvio = base === 0 ? (p.valorGlobal === 0 ? 0 : 100) : (Math.abs(e.valor - p.valorGlobal) / base) * 100;
  if (desvio > tol) {
    out.push({
      campo: "valor",
      erp: brl(e.valor),
      pncp: brl(p.valorGlobal),
      severidade: desvio > 5 ? "alta" : "media",
      mensagem: `Divergência de valor (${desvio.toFixed(2).replace(".", ",")}%): ERP ${brl(e.valor)} × PNCP ${brl(p.valorGlobal)}. Sinal para revisão.`,
    });
  }
  if (e.dataAssinatura !== p.dataAssinatura) {
    out.push(dif("dataAssinatura", e.dataAssinatura, p.dataAssinatura, "media", "data de assinatura"));
  }
  const sim = similaridadeObjeto(e.objeto, p.objetoContrato);
  if (sim < limiar) {
    out.push({
      campo: "objeto",
      erp: e.objeto,
      pncp: p.objetoContrato,
      severidade: sim < limiar / 2 ? "alta" : "media",
      mensagem: `Divergência de objeto (similaridade ${(sim * 100).toFixed(0)}%, limiar ${(limiar * 100).toFixed(0)}%): sinal para revisão.`,
    });
  }
  if (e.fornecedor && p.nomeRazaoSocialFornecedor && similaridadeObjeto(e.fornecedor, p.nomeRazaoSocialFornecedor) < 0.5) {
    out.push(dif("fornecedor", e.fornecedor, p.nomeRazaoSocialFornecedor, "baixa", "razão social"));
  }
  return out;
}

export function conciliar(erp: RegistroErp[], pncp: RegistroPncp[], opcoes: OpcoesConciliacao): ResultadoConciliacao {
  const tol = opcoes.toleranciaValorPercentual ?? 0.5;
  const limiar = opcoes.limiarSimilaridadeObjeto ?? 0.5;
  const fer = opcoes.feriados;

  const pares: { e: RegistroErp; p: RegistroPncp; tipo: TipoCasamento }[] = [];
  const erpLivres = new Set(erp.map((_, i) => i));
  const pncpLivres = new Set(pncp.map((_, i) => i));

  const passar = (cond: (e: RegistroErp, p: RegistroPncp) => boolean, tipo: TipoCasamento) => {
    for (const i of [...erpLivres]) {
      const e = erp[i] as RegistroErp;
      for (const j of pncpLivres) {
        if (cond(e, pncp[j] as RegistroPncp)) {
          pares.push({ e, p: pncp[j] as RegistroPncp, tipo });
          erpLivres.delete(i);
          pncpLivres.delete(j);
          break;
        }
      }
    }
  };
  const valorProx = (e: RegistroErp, p: RegistroPncp) =>
    e.valor === p.valorGlobal || (e.valor !== 0 && (Math.abs(e.valor - p.valorGlobal) / Math.abs(e.valor)) * 100 <= tol);

  passar(
    (e, p) =>
      normalizarNumero(e.numeroContrato, e.ano) === normalizarNumero(p.numeroContratoEmpenho, p.anoContrato) &&
      normalizarCnpj(e.cnpjFornecedor) === normalizarCnpj(p.niFornecedor),
    "exato",
  );
  passar(
    (e, p) => normalizarCnpj(e.cnpjFornecedor) === normalizarCnpj(p.niFornecedor) && valorProx(e, p) && e.dataAssinatura === p.dataAssinatura,
    "casado_por_aproximacao",
  );
  passar(
    (e, p) =>
      normalizarNumero(e.numeroContrato, e.ano) === normalizarNumero(p.numeroContratoEmpenho, p.anoContrato) &&
      valorProx(e, p) &&
      e.dataAssinatura === p.dataAssinatura,
    "casado_por_aproximacao",
  );

  const casados: Casado[] = pares.map(({ e, p, tipo }) => {
    const prazoLimite = prazoLimitePncp(e.dataAssinatura, e.modalidade, fer);
    const publicacao = p.dataPublicacaoPncp;
    const diasUteisAtraso = publicacao && publicacao > prazoLimite ? diasUteisEntre(prazoLimite, publicacao, fer) : 0;
    return { erp: e, pncp: p, tipoCasamento: tipo, divergencias: compararCampos(e, p, tol, limiar, tipo), prazoLimite, diasUteisAtraso };
  });

  const soNoErp: SoNoErp[] = [...erpLivres].map((i) => {
    const e = erp[i] as RegistroErp;
    const prazoLimite = prazoLimitePncp(e.dataAssinatura, e.modalidade, fer);
    const atrasada = opcoes.hoje > prazoLimite;
    return {
      erp: e,
      prazoLimite,
      situacao: atrasada ? "publicacao_atrasada" : "no_prazo",
      diasUteisAtraso: atrasada ? diasUteisEntre(prazoLimite, opcoes.hoje, fer) : 0,
    };
  });

  const soNoPncp = [...pncpLivres].map((j) => pncp[j] as RegistroPncp);

  const publicadosForaDoPrazo: ForaDoPrazo[] = casados
    .filter((c) => c.diasUteisAtraso > 0)
    .map((c) => ({ erp: c.erp, pncp: c.pncp, prazoLimite: c.prazoLimite, diasUteisAtraso: c.diasUteisAtraso }));

  const conformes = casados.filter((c) => c.divergencias.length === 0 && c.diasUteisAtraso === 0).length;
  const atrasados = soNoErp.filter((s) => s.situacao === "publicacao_atrasada").length;
  const total = casados.length + soNoErp.length + soNoPncp.length;

  return {
    casados,
    soNoErp,
    soNoPncp,
    publicadosForaDoPrazo,
    resumo: {
      total,
      casados: casados.length,
      casadosPorAproximacao: casados.filter((c) => c.tipoCasamento === "casado_por_aproximacao").length,
      conformes,
      comDivergencia: casados.filter((c) => c.divergencias.length > 0).length,
      soNoErp: soNoErp.length,
      soNoErpAtrasados: atrasados,
      soNoPncp: soNoPncp.length,
      publicadosForaDoPrazo: publicadosForaDoPrazo.length,
      percentualConformidade: total === 0 ? 100 : Math.round((conformes / total) * 1000) / 10,
    },
    fundamento: FUNDAMENTO,
    nota: NOTA,
  };
}
