// Dosimetria e prazo de defesa de sanções (Lei 14.133/2021, arts. 156 e 157). Funções puras.
// Fontes conferidas no Planalto: art. 156 §§3º a 6º e art. 157.

export type TipoSancao = "multa" | "impedimento" | "inidoneidade" | "outra";

export interface EntradaSancao {
  tipo: TipoSancao;
  /** Valores em reais; o cálculo interno usa centavos inteiros. */
  valorMulta?: number | undefined;
  valorContrato: number;
  prazoMeses?: number | undefined;
}

export interface ResultadoSancao {
  ok: boolean;
  avisos: string[];
}

export const NOTA_FERIADOS = "feriados locais não cadastrados: confira o calendário do órgão";
export const NOTA_FERIADOS_ORGAO = "considerados os feriados cadastrados pelo órgão; confira se o calendário está completo";

const centavos = (v: number) => Math.round(v * 100);

/** Classifica o texto livre do tipo de penalidade. Retorna "outra" quando não reconhece. */
export function classificarTipo(texto: string): TipoSancao {
  const t = texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (t.includes("inidone")) return "inidoneidade";
  if (t.includes("impediment")) return "impedimento";
  if (t.includes("multa")) return "multa";
  return "outra";
}

export function validarSancao(e: EntradaSancao): ResultadoSancao {
  const avisos: string[] = [];
  if (e.tipo === "multa") {
    const contrato = centavos(e.valorContrato);
    const multa = centavos(e.valorMulta ?? 0);
    if (contrato <= 0) {
      avisos.push("Valor do contrato não informado: não foi possível conferir os limites de 0,5% a 30% (art. 156, §3º).");
    } else if (multa * 1000 < contrato * 5) {
      avisos.push("Multa abaixo de 0,5% do valor do contrato (art. 156, §3º, Lei 14.133/2021).");
    } else if (multa * 100 > contrato * 30) {
      avisos.push("Multa acima de 30% do valor do contrato (art. 156, §3º, Lei 14.133/2021).");
    }
  } else if (e.tipo === "impedimento") {
    if (e.prazoMeses !== undefined && e.prazoMeses > 36) {
      avisos.push("Impedimento de licitar e contratar excede o prazo máximo de 3 anos (art. 156, §4º, Lei 14.133/2021).");
    }
  } else if (e.tipo === "inidoneidade") {
    if (e.prazoMeses !== undefined && (e.prazoMeses < 36 || e.prazoMeses > 72)) {
      avisos.push("Declaração de inidoneidade fora do prazo de 3 a 6 anos (art. 156, §5º, Lei 14.133/2021).");
    }
    avisos.push("A declaração de inidoneidade será precedida de análise jurídica (art. 156, §6º, Lei 14.133/2021).");
  }
  return { ok: avisos.length === 0, avisos };
}

const dataUtc = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return Date.UTC(a!, m! - 1, d!);
};
const isoUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const DIA = 86_400_000;

/**
 * Prazo de defesa da multa (art. 157): 15 dias úteis contados da intimação.
 * Exclui sábados, domingos e os feriados informados (AAAA-MM-DD); o primeiro dia contado é o dia útil seguinte.
 */
export function prazoDefesaMulta(dataIntimacao: string, feriados: string[] = []): { dataFinal: string; nota: string } {
  const f = new Set(feriados);
  let ms = dataUtc(dataIntimacao);
  let contados = 0;
  while (contados < 15) {
    ms += DIA;
    const dow = new Date(ms).getUTCDay();
    if (dow === 0 || dow === 6 || f.has(isoUtc(ms))) continue;
    contados++;
  }
  return { dataFinal: isoUtc(ms), nota: feriados.length === 0 ? NOTA_FERIADOS : NOTA_FERIADOS_ORGAO };
}
