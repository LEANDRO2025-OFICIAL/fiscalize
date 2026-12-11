import { and, eq, isNotNull, lte } from "drizzle-orm";
import type { Tx } from "@contratacao/db/client";
import { ataItem, ataRegistroPreco } from "@contratacao/db/schema";
import { atas, type agenda } from "@contratacao/domain";
import { eventosDasAtas } from "@/lib/atas";

interface AtaAgenda {
  id: string;
  numero: string;
  ano: number;
  dataAssinatura: string;
  vigenciaFim: string;
  prorrogadaAte: string | null;
}

export function montarPrazosDasAtas(registros: AtaAgenda[], consumos: {
  id: string; ataId: string; numero: string; ano: number; numeroItem: number; dataUltrapassagem: string | null;
}[]): agenda.PrazoAgenda[] {
  const vigencias = registros.flatMap((a) => atas.marcosVigencia(a).map(({ dias, data }): agenda.PrazoAgenda => ({
    origem: "ata_vigencia", id: `${a.id}-${dias}`, ataMarcoDias: dias, ataVigenciaFim: a.prorrogadaAte ?? a.vigenciaFim, data,
    titulo: `Ata ${a.numero}/${a.ano}, marco de ${dias} dias para o fim da vigência`,
    href: `/atas/${a.id}`,
  })));
  const marcosConsumo = consumos.flatMap((i): agenda.PrazoAgenda[] => i.dataUltrapassagem ? [{
    origem: "ata_consumo", id: i.id, data: i.dataUltrapassagem,
    titulo: `Ata ${i.numero}/${i.ano}, item ${i.numeroItem} ultrapassou 80% de consumo`,
    href: `/atas/${i.ataId}#item-${i.id}`,
  }] : []);
  return [...vigencias, ...marcosConsumo];
}

export async function buscarPrazosDasAtas(db: Tx, org: string, hoje: string) {
  const ativas = and(eq(ataRegistroPreco.organizacaoId, org), eq(ataRegistroPreco.situacao, "ativa"));
  const [registros, consumos] = await Promise.all([
    db.select({
      id: ataRegistroPreco.id, numero: ataRegistroPreco.numero, ano: ataRegistroPreco.ano,
      dataAssinatura: ataRegistroPreco.dataAssinatura, vigenciaFim: ataRegistroPreco.vigenciaFim, prorrogadaAte: ataRegistroPreco.prorrogadaAte,
    }).from(ataRegistroPreco).where(ativas),
    db.select({
      id: ataItem.id, ataId: ataItem.ataId, numero: ataRegistroPreco.numero, ano: ataRegistroPreco.ano,
      numeroItem: ataItem.numeroItem, dataUltrapassagem: ataItem.dataUltrapassagem,
    }).from(ataItem).innerJoin(ataRegistroPreco, eq(ataRegistroPreco.id, ataItem.ataId))
      .where(and(ativas, isNotNull(ataItem.dataUltrapassagem), lte(ataItem.dataUltrapassagem, hoje))),
  ]);
  const eventos = await eventosDasAtas(db, org, registros.map((a) => a.id));
  const emVigor = registros.map((a) => ({ ...a, ...atas.situacaoEfetiva({ ...a, situacao: "ativa" }, eventos.get(a.id) ?? []) }))
    .filter((a) => a.situacao === "ativa" && (a.prorrogadaAte ?? a.vigenciaFim) >= hoje);
  const ids = new Set(emVigor.map((a) => a.id));
  return montarPrazosDasAtas(emVigor, consumos.filter((i) => ids.has(i.ataId)));
}
