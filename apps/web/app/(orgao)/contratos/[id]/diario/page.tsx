import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, inArray } from "drizzle-orm";
import { evidencia } from "@contratacao/db/schema";
import { comOrganizacao } from "@contratacao/db/client";
import { diario, hojeISO } from "@contratacao/domain";
import { FormularioComplementoDiario, FormularioDiarioObra, FormularioFotoDiario } from "@/components/formulario-diario-obra";
import { Cabecalho, Cartao } from "@/components/ui";
import { acessarDiario, competenciaDiarioValida, listarDiario, PODE_USAR_DIARIO } from "@/lib/diario-obra";
import { formatarData, formatarDataHora } from "@/lib/formatar";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao } from "@/lib/sessao";

export default async function PaginaDiario({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ competencia?: string | string[] }>;
}) {
  const { id } = await params;
  const sessao = await getSessao();
  if (!uuidValido(id) || !PODE_USAR_DIARIO.includes(sessao.papel)) notFound();

  const agora = new Date();
  const hoje = hojeISO(agora);
  const consulta = (await searchParams).competencia;
  const competencia = competenciaDiarioValida(consulta) ? consulta : hoje.slice(0, 7);
  const dataInicial = hoje.startsWith(competencia) ? hoje : `${competencia}-01`;
  const org = sessao.organizacaoId;
  const dados = await comOrganizacao(org, async (db) => {
    const acesso = await acessarDiario(db, sessao, id);
    if (acesso.negado) return null;
    const registros = await listarDiario(db, org, id, competencia);
    const fotos = registros.length ? await db.select({
      id: evidencia.id, diarioId: evidencia.diarioObraId, complementoId: evidencia.diarioComplementoId,
      sha256: evidencia.sha256, posicao: evidencia.diarioFotoPosicao,
    }).from(evidencia).where(and(
      eq(evidencia.organizacaoId, org), eq(evidencia.contratoId, id),
      inArray(evidencia.diarioObraId, registros.map((registro) => registro.id)),
    )).orderBy(asc(evidencia.diarioFotoPosicao)) : [];
    return { numero: acesso.contrato.numero, registros, fotos };
  });
  if (!dados) notFound();

  const resumo = diario.resumirMes(dados.registros, competencia);
  const efetivoMedio = resumo && new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(resumo.efetivoMedio);
  return (
    <>
      <p className="mb-2 text-sm"><Link href={`/contratos/${id}`} className="text-primario hover:underline">← Contrato {dados.numero}</Link></p>
      <Cabecalho titulo="Diário de obra" descricao="Registro diário da fiscalização do contrato." />
      <form method="get" className="mb-5 flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm font-medium">Competência
          <input className="rounded-lg border border-borda px-3 py-2" type="month" name="competencia"
            defaultValue={competencia} min="0001-01" max="9999-12" required />
        </label>
        <button className="rounded-lg border border-borda px-4 py-2 text-sm font-semibold" type="submit">Consultar</button>
      </form>

      <Cartao titulo="Novo registro" className="mb-6">
        <div className="px-5 py-4">
          <p className="mb-4 text-sm text-texto-suave">Cada data aceita um registro. Após 48 horas da criação, use o complemento para acrescentar informações.</p>
          <FormularioDiarioObra key={competencia} contratoId={id} dataInicial={dataInicial} />
        </div>
      </Cartao>

      <h2 className="mb-2 text-lg font-semibold">Registros de {competencia.split("-").reverse().join("/")}</h2>
      {resumo
        ? <p className="mb-4 text-sm text-texto-suave">{resumo.diasRegistrados} dias registrados | {resumo.diasImpraticaveis} dias impraticáveis | Efetivo médio diário de {efetivoMedio} pessoas</p>
        : <p className="text-sm text-texto-suave">Nenhum registro nesta competência.</p>}
      <div className="space-y-4">
        {dados.registros.map((registro) => {
          const fotos = dados.fotos.filter((foto) => foto.diarioId === registro.id);
          const permiteEdicao = diario.permiteEdicao(registro.criadoEm, agora);
          return (
            <Cartao key={registro.id} titulo={formatarData(registro.data)}>
              <div className="space-y-3 px-5 py-4 text-sm">
                <p>{diario.CLIMAS[registro.clima]} | Efetivo próprio {registro.efetivoProprio} | Terceiros {registro.efetivoTerceiros}</p>
                <div><h3 className="font-semibold">Serviços executados</h3><p className="whitespace-pre-wrap break-words">{registro.servicosExecutados}</p></div>
                {registro.ocorrencias && <div><h3 className="font-semibold">Ocorrências</h3><p className="whitespace-pre-wrap break-words">{registro.ocorrencias}</p></div>}
                {registro.equipamentos && <div><h3 className="font-semibold">Equipamentos</h3><p className="whitespace-pre-wrap break-words">{registro.equipamentos}</p></div>}
                {permiteEdicao ? (
                  <details>
                    <summary className="mb-3 cursor-pointer font-medium text-primario">Editar registro</summary>
                    <FormularioDiarioObra contratoId={id} dataInicial={registro.data} registro={registro} />
                  </details>
                ) : <p className="text-texto-suave">Prazo de edição encerrado.</p>}
                <section className="space-y-2">
                  <h3 className="font-semibold">Fotos do registro ({fotos.length}/5, incluindo complementos)</h3>
                  <Miniaturas fotos={fotos.filter((foto) => !foto.complementoId)} />
                  {fotos.length < 5 && permiteEdicao && <FormularioFotoDiario contratoId={id} diarioId={registro.id} />}
                  {fotos.length < 5 && !permiteEdicao && <p className="text-texto-suave">Para anexar uma foto, use um complemento.</p>}
                </section>
                {registro.complementos.length > 0 && (
                  <div>
                    <h3 className="font-semibold">Complementos</h3>
                    <ul className="mt-2 space-y-2">
                      {registro.complementos.map((complemento) => (
                        <li key={complemento.id} className="border-l border-borda pl-3">
                          <p className="text-xs text-texto-suave">{formatarDataHora(complemento.criadoEm)}</p>
                          <p className="whitespace-pre-wrap break-words">{complemento.texto}</p>
                          <Miniaturas fotos={fotos.filter((foto) => foto.complementoId === complemento.id)} />
                          {fotos.length < 5 && (
                            <details className="mt-2">
                              <summary className="mb-2 cursor-pointer font-medium text-primario">Anexar foto ao complemento</summary>
                              <FormularioFotoDiario contratoId={id} diarioId={registro.id} complementoId={complemento.id} />
                            </details>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <details>
                  <summary className="mb-3 cursor-pointer font-medium text-primario">Complementar registro</summary>
                  <FormularioComplementoDiario contratoId={id} diarioId={registro.id} />
                </details>
              </div>
            </Cartao>
          );
        })}
      </div>
    </>
  );
}

function Miniaturas({ fotos }: { fotos: { id: string; posicao: number | null; sha256: string }[] }) {
  if (!fotos.length) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-3">
      {fotos.map((foto) => {
        const link = `/api/evidencias/${foto.id}/arquivo`;
        return (
          <li key={foto.id}>
            <a href={link} target="_blank" rel="noreferrer" className="block hover:underline">
              <img src={link} alt={`Foto ${foto.posicao} do diário`} width={128} height={96}
                loading="lazy" className="h-24 w-32 rounded border border-borda object-cover" />
              <span className="font-mono text-xs">SHA-256 {foto.sha256.slice(0, 12)}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
