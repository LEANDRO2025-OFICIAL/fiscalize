// IMR (migração 0024): leitura para páginas e APIs e permissões. As regras puras ficam em @contratacao/domain (imr).
import { and, asc, eq } from "drizzle-orm";
import type { Tx } from "@contratacao/db/client";
import { contratoIndicador, medicaoIndicador, type FaixaIndicador } from "@contratacao/db/schema";
import { imr } from "@contratacao/domain";

export const PODE_GERIR_IMR = ["administrador", "controlador"];
export const PODE_APURAR_IMR = ["administrador", "controlador", "fiscal"];

export async function listarIndicadores(db: Tx, organizacaoId: string, contratoId: string) {
  return db.select({ id: contratoIndicador.id, nome: contratoIndicador.nome, descricao: contratoIndicador.descricao, meta: contratoIndicador.meta, peso: contratoIndicador.peso, faixas: contratoIndicador.faixas, ativo: contratoIndicador.ativo })
    .from(contratoIndicador)
    .where(and(eq(contratoIndicador.organizacaoId, organizacaoId), eq(contratoIndicador.contratoId, contratoId)))
    .orderBy(asc(contratoIndicador.criadoEm));
}

/** Valor bruto da medição (reais, numeric) em centavos inteiros. */
export const valorMedidoCentavos = (valorBruto: string | number) => Math.round(Number(valorBruto) * 100);

export type LinhaApuracao = { indicadorId: string; nome: string; meta: string; peso: number; apurado: boolean; percentualAtendido: number | null; observacao: string | null; fator: number | null };

export async function carregarApuracao(db: Tx, organizacaoId: string, medicaoId: string, contratoId: string, valorBruto: string | number) {
  const indicadores = (await listarIndicadores(db, organizacaoId, contratoId)).filter((i) => i.ativo);
  const apurados = await db.select({ indicadorId: medicaoIndicador.indicadorId, percentual: medicaoIndicador.percentualAtendido, observacao: medicaoIndicador.observacao })
    .from(medicaoIndicador).where(and(eq(medicaoIndicador.organizacaoId, organizacaoId), eq(medicaoIndicador.medicaoId, medicaoId)));
  const porIndicador = new Map(apurados.map((a) => [a.indicadorId, a]));
  const linhas: LinhaApuracao[] = indicadores.map((i) => {
    const a = porIndicador.get(i.id);
    const pct = a ? Number(a.percentual) : null;
    return { indicadorId: i.id, nome: i.nome, meta: i.meta, peso: Number(i.peso), apurado: !!a, percentualAtendido: pct, observacao: a?.observacao ?? null, fator: pct === null ? null : imr.fatorIndicador(i.faixas as FaixaIndicador[], pct) };
  });
  const comFator = linhas.filter((l) => l.fator !== null).map((l) => ({ peso: l.peso, fator: l.fator! }));
  const fator = comFator.length ? imr.fatorGlobal(comFator) : null;
  const valorMedido = valorMedidoCentavos(valorBruto);
  return { linhas, fatorGlobal: fator, valorMedidoCentavos: valorMedido, glosaSugeridaCentavos: fator === null ? null : imr.glosaImrCentavos(valorMedido, fator) };
}
