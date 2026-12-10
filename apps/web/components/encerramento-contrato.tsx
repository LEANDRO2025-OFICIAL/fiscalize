import Link from "next/link";
import { encerramento } from "@contratacao/domain";
import { Cartao, Selo } from "@/components/ui";

const tons = { ok: "sucesso", pendente: "alerta", nao_se_aplica: "neutro" } as const;

export function EncerramentoContrato({ contratoId, itens }: {
  contratoId: string;
  itens: readonly encerramento.ItemChecklistEncerramento[];
}) {
  const links: Record<encerramento.ItemChecklistEncerramento["chave"], string> = {
    recebimento: "/recebimentos",
    medicoes: "#medicoes",
    saldo: "#execucao-financeira",
    obrigacoes: "/obrigacoes",
    ocorrencias: "/ocorrencias",
    penalidades: `/contratos/${contratoId}/penalidades`,
    garantia: "#garantia",
    determinacoes: "/determinacoes",
  };

  return (
    <Cartao titulo={encerramento.TITULO_ENCERRAMENTO} className="mt-6">
      <ul className="divide-y divide-borda px-5 text-sm">
        {itens.map((item) => (
          <li key={item.chave} className="flex items-start justify-between gap-4 py-3">
            <div>
              <Link href={links[item.chave]} className="font-semibold text-primario hover:underline">{item.rotulo}</Link>
              <p className="mt-1 text-texto-suave">{item.detalhe}</p>
            </div>
            <Selo tom={item.chave === "saldo" ? "neutro" : tons[item.situacao]}>
              {item.chave === "saldo" ? "Informativo" : encerramento.ROTULO_SITUACAO_ENCERRAMENTO[item.situacao]}
            </Selo>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}
