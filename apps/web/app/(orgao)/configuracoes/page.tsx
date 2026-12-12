import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { comOrganizacao } from "@contratacao/db/client";
import { organizacao } from "@contratacao/db/schema";
import { FormularioRegistro } from "@/components/formulario-registro";
import { Cabecalho, Cartao } from "@/components/ui";
import { getSessao } from "@/lib/sessao";

export default async function PaginaConfiguracoes() {
  const sessao = await getSessao();
  const [orgao] = sessao.papel === "administrador"
    ? await comOrganizacao(sessao.organizacaoId, (db) => db.select({ slug: organizacao.slugPublico }).from(organizacao)
      .where(and(eq(organizacao.id, sessao.organizacaoId), eq(organizacao.tipo, "orgao"))))
    : [];

  return (
    <>
      <Cabecalho titulo="Configurações" />
      <Cartao titulo="Portal de transparência">
        <div className="space-y-4 p-5">
          {orgao ? (
            <>
              <p className="text-sm text-texto-suave">
                {orgao.slug ? (
                  <>Portal ativo em <Link className="text-primario underline" href={`/transparencia/${orgao.slug}`}>/transparencia/{orgao.slug}</Link>.</>
                ) : "Portal desligado."}
              </p>
              <p className="text-sm text-texto-suave">
                Revise os objetos e as justificativas de quebra de ordem antes de ativar a publicação. Mantenha esses textos livres de informações pessoais.
              </p>
              <FormularioRegistro endpoint="/api/configuracoes/transparencia" rotulo="Salvar endereço" key={orgao.slug ?? "desligado"}>
                <label className="grid max-w-sm gap-1 text-sm font-medium">
                  Endereço público
                  <input className="rounded-lg border border-borda px-3 py-2" name="slug" defaultValue={orgao.slug ?? ""}
                    minLength={3} maxLength={40} pattern={String.raw`[a-z0-9\-]{3,40}`} aria-describedby="dica-slug" />
                </label>
                <p id="dica-slug" className="text-sm text-texto-suave">Use de 3 a 40 caracteres: letras minúsculas, números e hífen. Deixe em branco para desligar.</p>
              </FormularioRegistro>
            </>
          ) : <p className="text-sm text-texto-suave">A configuração do portal é feita pelo administrador do órgão.</p>}
        </div>
      </Cartao>
    </>
  );
}
