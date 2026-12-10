import { comOrganizacao } from "@contratacao/db/client";
import { getSessao } from "@/lib/sessao";
import { listarFeriados, PODE_GERIR_FERIADOS } from "@/lib/feriados";
import { Cabecalho, Cartao, Vazio } from "@/components/ui";
import { GerirFeriados } from "@/components/gerir-feriados";

const br = (d: string) => d.split("-").reverse().join("/");

export default async function PaginaFeriados() {
  const sessao = await getSessao();
  const feriados = await comOrganizacao(sessao.organizacaoId, (db) => listarFeriados(db, sessao.organizacaoId));
  const podeGerir = PODE_GERIR_FERIADOS.includes(sessao.papel);
  return (
    <>
      <Cabecalho titulo="Feriados do órgão" descricao="Datas que não contam como dia útil no prazo de defesa da multa. Sábados e domingos já são excluídos." />
      <Cartao titulo="Calendário do órgão">
        {podeGerir ? <GerirFeriados feriados={feriados} /> : feriados.length === 0 ? (
          <Vazio titulo="Nenhum feriado cadastrado" texto="O administrador do órgão cadastra os feriados locais aqui." />
        ) : (
          <ul className="divide-y divide-borda">{feriados.map((x) => <li key={x.id} className="px-5 py-3 text-sm"><span className="tabular font-medium">{br(x.data)}</span> <span className="text-texto-suave">· {x.descricao}</span></li>)}</ul>
        )}
        {podeGerir && feriados.length === 0 && <p className="px-5 pb-4 text-xs text-texto-suave">Nenhum feriado cadastrado: o prazo da multa segue sem feriados locais e avisa para conferir o calendário.</p>}
      </Cartao>
    </>
  );
}
