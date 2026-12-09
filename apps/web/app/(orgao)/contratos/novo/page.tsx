import Link from "next/link";
import { notFound } from "next/navigation";
import { eq, isNotNull, and } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { contrato, organizacao } from "@contratacao/db/schema";
import { getSessao } from "@/lib/sessao";
import { Cabecalho, Cartao, Vazio } from "@/components/ui";
import { CicloContratacao } from "@/components/ciclo-contratacao";
import { NovoContrato } from "@/components/novo-contrato";
import { carregarCiclo } from "@/lib/ciclo-carga";
import { PODE_GERAR_CONTRATO } from "@/lib/contrato-da-licitacao";
import { carregarOrigemDoContrato } from "@/lib/origem-contrato";
import { uuidValido } from "@/lib/planejamento-controle";

export default async function PaginaNovoContrato({ searchParams }: { searchParams: Promise<{ licitacao?: string | string[] }> }) {
  const sessao = await getSessao();
  const { licitacao: parametro } = await searchParams;
  const licitacaoId = typeof parametro === "string" ? parametro : null;
  if (parametro !== undefined && !(licitacaoId && uuidValido(licitacaoId))) notFound();
  return comOrganizacao(sessao.organizacaoId, async (db) => {
  if (!["administrador", "controlador", "fiscal"].includes(sessao.papel)) {
    return <Cartao><Vazio titulo="Sem permissão" texto="Seu perfil não pode cadastrar contratos." /></Cartao>;
  }

  // Contrato gerado a partir da licitação: o formulário abre preenchido com o que a licitação e o TR registram.
  if (licitacaoId) {
    if (!PODE_GERAR_CONTRATO.includes(sessao.papel)) {
      return <Cartao><Vazio titulo="Sem permissão" texto="Seu perfil não pode gerar o contrato de uma licitação." /></Cartao>;
    }
    const origem = await carregarOrigemDoContrato(db, sessao.organizacaoId, licitacaoId);
    if (!origem) notFound();
    const elos = await carregarCiclo(db, sessao.organizacaoId, sessao.papel, { licitacaoId });
    return (
      <>
        <p className="mb-2 text-sm"><Link href={`/licitacoes/${licitacaoId}`} className="text-texto-suave hover:text-primario">← Licitação {origem.licitacao.numero}</Link></p>
        <Cabecalho titulo="Gerar contrato" descricao={`A partir da licitação ${origem.licitacao.numero}. Confira e complete os dados antes de cadastrar.`} />
        <CicloContratacao elos={elos} />
        <Cartao>
          {origem.recusa ? (
            <div className="px-5 py-6 text-sm">
              <p role="status">{origem.recusa}</p>
              {origem.contratoExistente && (
                <p className="mt-2"><Link href={`/contratos/${origem.contratoExistente.id}`} className="font-semibold text-primario hover:underline">Abrir o contrato {origem.contratoExistente.numero}</Link></p>
              )}
            </div>
          ) : <NovoContrato cnpjOrgao="" jaImportados={[]} rascunho={origem.rascunho} />}
        </Cartao>
      </>
    );
  }

  const [org] = await db.select({ cnpj: organizacao.cnpj }).from(organizacao).where(eq(organizacao.id, sessao.organizacaoId));
  const cnpj = org?.cnpj.replace(/\D/g, "") ?? "";
  const importados = await db.select({ p: contrato.pncpNumeroControle }).from(contrato).where(and(eq(contrato.organizacaoId, sessao.organizacaoId), isNotNull(contrato.pncpNumeroControle)));

  return (
    <>
      <p className="mb-2 text-sm"><Link href="/contratos" className="text-texto-suave hover:text-primario">← Contratos</Link></p>
      <Cabecalho titulo="Novo contrato" descricao="Importe do PNCP ou cadastre manualmente." />
      <Cartao>
        <NovoContrato cnpjOrgao={/^0+$/.test(cnpj) ? "" : cnpj} jaImportados={importados.map((i) => i.p!)} />
      </Cartao>
    </>
  );
  });
}
