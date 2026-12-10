import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { contrato, itemContratado, medicao, recebimento, usuario } from "@contratacao/db/schema";
import { classeAbcPorDescricao, curvaAbc, participacaoPorClasse } from "@contratacao/domain/src/orcamento-obra";
import { getSessao } from "@/lib/sessao";
import { lerMemoria } from "@/lib/medicao";
import { formatarData, formatarMoeda } from "@/lib/formatar";
import { Cabecalho, Cartao, Indicador, Selo, Tabela } from "@/components/ui";
import { ApuracaoImr } from "@/components/apuracao-imr";
import { PODE_APURAR_IMR, carregarApuracao } from "@/lib/imr";
import { imr as dominioImr } from "@contratacao/domain";
import { AcoesMedicao, ItemMedicao } from "@/components/medicao";

const sel = { rascunho: ["neutro", "Rascunho"], submetida: ["alerta", "Submetida"], aprovada: ["sucesso", "Aprovada"], rejeitada: ["erro", "Rejeitada"] } as const;
const selRec = { pendente: ["alerta", "Recebimento pendente"], conforme: ["sucesso", "Recebida conforme"], divergente: ["erro", "Recebida com divergência"] } as const;

export default async function PaginaMedicao({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sessao = await getSessao();
  return comOrganizacao(sessao.organizacaoId, async (db) => {
  const org = sessao.organizacaoId;
  const [m] = await db.select().from(medicao).where(and(eq(medicao.id, id), eq(medicao.organizacaoId, org)));
  if (!m) notFound();
  const [c] = await db.select({ id: contrato.id, numero: contrato.numero, objeto: contrato.objeto }).from(contrato).where(eq(contrato.id, m.contratoId));
  const [rec] = await db.select().from(recebimento).where(and(eq(recebimento.medicaoId, id), eq(recebimento.organizacaoId, org)));
  const nomes = new Map((await db.select({ id: usuario.id, nome: usuario.nome }).from(usuario).where(eq(usuario.organizacaoId, org))).map((u) => [u.id, u.nome]));
  const mem = lerMemoria(m.memoriaCalculo);
  const linhas = Array.isArray(mem?.linhas) ? mem.linhas : [];
  const glosas = Array.isArray(mem?.glosas) ? mem.glosas : [];
  const itens = await db.select({
    descricao: itemContratado.descricao,
    quantidade: itemContratado.quantidadeTotal,
    valorUnitario: itemContratado.valorUnitario,
  }).from(itemContratado).where(and(eq(itemContratado.contratoId, m.contratoId), eq(itemContratado.organizacaoId, org))).orderBy(itemContratado.ordem);
  const curva = curvaAbc(itens.map((i) => ({ descricao: i.descricao, quantidade: Number(i.quantidade), valorUnitario: Number(i.valorUnitario) })));
  const participacao = participacaoPorClasse(linhas, curva);
  const [tom, rot] = sel[m.situacao];
  const apuracao = sessao.papel === "fornecedor" ? null : await carregarApuracao(db, org, id, m.contratoId, m.valorBruto);
  const fmtFator = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 4 });

  return (
    <>
      <p className="mb-2 text-sm"><Link href="/medicoes" className="text-texto-suave hover:text-primario">← Medições</Link></p>
      <Cabecalho titulo={`Medição ${m.numero} · ${c?.numero ?? ""}`} descricao={`${c?.objeto ?? ""} · competência ${formatarData(m.competencia)}`} acao={<div className="flex gap-2"><Selo tom={tom}>{rot}</Selo>{rec && <Selo tom={selRec[rec.situacao][0]}>{selRec[rec.situacao][1]}</Selo>}</div>} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Indicador rotulo="Valor bruto" valor={formatarMoeda(m.valorBruto)} />
        <Indicador rotulo="Glosas" valor={formatarMoeda(m.valorGlosa)} tom={Number(m.valorGlosa) > 0 ? "alerta" : "neutro"} />
        <Indicador rotulo="Valor líquido" valor={formatarMoeda(m.valorLiquido)} tom="primario" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Cartao titulo="Memória de cálculo" className="lg:col-span-3">
          {participacao && (
            <p className="border-b border-borda px-5 py-3 text-sm font-medium">
              Nesta medição, {participacao.A.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% do valor medido está em itens da classe A
            </p>
          )}
          {(linhas.length > 0 || glosas.length > 0) && (
            <Tabela colunas={[{ rotulo: "Item" }, { rotulo: "Quantidade", alinhar: "direita" }, { rotulo: "Unitário", alinhar: "direita" }, { rotulo: "Subtotal", alinhar: "direita" }]}>
              {linhas.map((l, i) => {
                const classe = classeAbcPorDescricao(curva, l.descricao);
                return (
                  <tr key={i} className={classe === "A" ? "bg-alerta-suave!" : undefined}>
                    <td className="px-5 py-3"><ItemMedicao descricao={l.descricao} classe={classe} /></td>
                    <td className="tabular px-5 py-3 text-right">{l.quantidade.toLocaleString("pt-BR")} {l.unidade}</td>
                    <td className="tabular px-5 py-3 text-right">{formatarMoeda(l.unitario)}</td>
                    <td className="tabular px-5 py-3 text-right font-medium">{formatarMoeda(l.subtotal)}</td>
                  </tr>
                );
              })}
              {glosas.map((g, i) => (
                <tr key={i} className="bg-erro-suave/40"><td className="px-5 py-3" colSpan={3}>Glosa: {g.motivo}</td><td className="tabular px-5 py-3 text-right text-erro">- {formatarMoeda(g.valor)}</td></tr>
              ))}
            </Tabela>
          )}
          {mem?.rejeicao && <p className="border-t border-borda px-5 py-3 text-sm text-erro">Rejeitada por {nomes.get(mem.rejeicao.por) ?? "—"}: {mem.rejeicao.motivo}</p>}
        </Cartao>

        <div className="space-y-6 lg:col-span-2">
          {apuracao && (
            <Cartao titulo="Apuração do IMR">
              <ApuracaoImr
                medicaoId={m.id}
                podeLancar={PODE_APURAR_IMR.includes(sessao.papel) && m.situacao !== "aprovada"}
                linhas={apuracao.linhas.map((l) => ({ indicadorId: l.indicadorId, nome: l.nome, meta: l.meta, pesoTexto: l.peso.toLocaleString("pt-BR", { maximumFractionDigits: 2 }), percentualAtendido: l.percentualAtendido, observacao: l.observacao, fatorTexto: l.fator === null ? null : fmtFator(l.fator) }))}
                fatorGlobalTexto={apuracao.fatorGlobal === null ? null : fmtFator(apuracao.fatorGlobal)}
                glosaTexto={apuracao.glosaSugeridaCentavos === null ? null : formatarMoeda(apuracao.glosaSugeridaCentavos / 100)}
                textoSugestao={dominioImr.TEXTO_SUGESTAO_IMR}
              />
            </Cartao>
          )}
          <Cartao titulo="Fluxo">
            <dl className="space-y-2 px-5 py-4 text-sm">
              <div><dt className="text-xs text-texto-suave">Registrada por</dt><dd>{m.criadoPorId ? nomes.get(m.criadoPorId) ?? "—" : "—"}</dd></div>
              <div><dt className="text-xs text-texto-suave">Aprovada por</dt><dd>{m.aprovadoPorId ? nomes.get(m.aprovadoPorId) ?? "—" : "—"}</dd></div>
              {rec && rec.situacao !== "pendente" && <div><dt className="text-xs text-texto-suave">Parecer do recebimento</dt><dd>{rec.parecer}</dd></div>}
            </dl>
            <div className="border-t border-borda"><AcoesMedicao id={m.id} situacao={m.situacao} papel={sessao.papel} ehAutor={m.criadoPorId === sessao.usuarioId} recebimento={rec ? { situacao: rec.situacao } : null} /></div>
          </Cartao>
        </div>
      </div>
    </>
  );
  });
}
