import { and, eq, sql } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { contrato, medicao, organizacao } from "@contratacao/db/schema";
import { agenda, fornecedores, gestao, hojeISO } from "@contratacao/domain";
import { buscarPrazosAgenda } from "@/lib/agenda";
import { buscarAlertas } from "@/lib/alertas";
import { carregarPainelCiclo } from "@/lib/painel-ciclo-carga";

/** Reúne os números do órgão da sessão e monta a minuta do relatório gerencial da competência (AAAA-MM). */
export async function carregarRelatorioGerencial(org: string, papel: string, competencia: string) {
  // Competência passada: alertas e prazos valem no último dia dela; senão, hoje (fuso de Brasília).
  const hoje = gestao.dataReferenciaCompetencia(competencia, hojeISO());
  const [alertas, prazos, base] = await Promise.all([
    buscarAlertas(org, hoje),
    buscarPrazosAgenda(org),
    comOrganizacao(org, async (db) => {
      const [orgao] = await db.select({ nome: organizacao.nome }).from(organizacao).where(eq(organizacao.id, org));
      const vigentes = await db.select({
        id: contrato.id, fornecedorNome: contrato.fornecedorNome, fornecedorCnpj: contrato.fornecedorCnpj, valorGlobal: contrato.valorGlobal,
      }).from(contrato).where(and(eq(contrato.organizacaoId, org), eq(contrato.situacao, "vigente")));
      const mes = sql`to_char(${medicao.competencia}, 'YYYY-MM')`;
      const [med] = await db.select({
        mes: sql<string>`coalesce(sum(${medicao.valorLiquido}) filter (where ${mes} = ${competencia}), 0)`,
        acumulado: sql<string>`coalesce(sum(${medicao.valorLiquido}) filter (where ${mes} <= ${competencia}), 0)`,
        glosas: sql<string>`coalesce(sum(${medicao.valorGlosa}) filter (where ${mes} = ${competencia}), 0)`,
      }).from(medicao).where(and(eq(medicao.organizacaoId, org), eq(medicao.situacao, "aprovada")));
      const ciclo = await carregarPainelCiclo(db, org, papel, hoje);
      return { orgao: orgao?.nome ?? "", vigentes, med, ciclo };
    }),
  ]);

  const concentracao = fornecedores.consolidarPorFornecedor(base.vigentes);
  const prazosProximos30 = agenda.consolidarPrazos(prazos, hoje)
    .filter((p) => p.situacao !== "marco" && p.diasRestantes >= 0 && p.diasRestantes <= 30)
    .map((p) => ({ data: p.data, titulo: p.titulo }));

  return gestao.gerarRelatorioGerencial({
    orgao: base.orgao,
    competencia,
    dataReferencia: hoje,
    ciclo: base.ciclo,
    financeiro: {
      contratado: base.vigentes.reduce((t, c) => t + Number(c.valorGlobal), 0),
      medidoNoMes: Number(base.med?.mes ?? 0),
      acumulado: Number(base.med?.acumulado ?? 0),
      glosas: Number(base.med?.glosas ?? 0),
    },
    fornecedores: {
      hhi: concentracao.indiceHHI,
      faixa: concentracao.faixa,
      maiores: concentracao.fornecedores.slice(0, 5).map((f) => ({
        nome: f.nome, contratos: f.contratos, valor: f.valorTotalCentavos / 100, participacaoPercentual: f.participacaoPercentual,
      })),
    },
    alertas: alertas.map((a) => ({ nivel: a.nivel, titulo: a.titulo })),
    prazosProximos30,
  });
}
