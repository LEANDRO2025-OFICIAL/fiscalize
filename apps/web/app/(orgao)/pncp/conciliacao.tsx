"use client";

import { useState, type FormEvent } from "react";
import { Tabela } from "@/components/ui";
import { formatarData } from "@/lib/formatar";
import { LIMITE_CSV_PNCP, type RespostaConciliacaoPncp } from "@/lib/pncp-conciliacao";

const campos = {
  numero: "Número do contrato",
  ano: "Ano do contrato",
  cnpj: "CNPJ",
  fornecedor: "Fornecedor",
  objeto: "Objeto",
  valor: "Valor",
  dataAssinatura: "Data de assinatura",
};

function linhasDeDivergencia(resultado: RespostaConciliacaoPncp) {
  return [
    ...resultado.soNoErp.map(({ erp, situacao, prazoLimite }) => ({
      numero: erp.numeroContrato,
      divergencia: situacao === "publicacao_atrasada"
        ? "Sem vínculo na base local · prazo de publicação vencido"
        : "Sem vínculo na base local",
      erp: "—",
      pncp: "—",
      prazo: formatarData(prazoLimite),
    })),
    ...resultado.casados.flatMap(({ erp, divergencias }) => divergencias.map((d) => ({
      numero: erp.numeroContrato,
      divergencia: `${campos[d.campo]} divergente`,
      erp: d.campo === "dataAssinatura" ? formatarData(d.erp) : d.erp,
      pncp: d.campo === "dataAssinatura" ? formatarData(d.pncp) : d.pncp,
      prazo: "—",
    }))),
    ...resultado.publicadosForaDoPrazo.map(({ erp, pncp, prazoLimite }) => ({
      numero: erp.numeroContrato,
      divergencia: "Publicado fora do prazo",
      erp: "—",
      pncp: formatarData(pncp.dataPublicacaoPncp),
      prazo: formatarData(prazoLimite),
    })),
    ...resultado.soNoPncp.map((p) => ({
      numero: p.numeroContratoEmpenho,
      divergencia: "Contrato sem correspondente no CSV",
      erp: "—",
      pncp: p.numeroControlePNCP,
      prazo: "—",
    })),
  ];
}

export function ConciliacaoPncp() {
  const [resultado, setResultado] = useState<RespostaConciliacaoPncp | null>(null);
  const [erros, setErros] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const linhas = resultado ? linhasDeDivergencia(resultado) : [];

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setResultado(null);
    setErros([]);
    const arquivo = new FormData(evento.currentTarget).get("arquivo");
    if (!(arquivo instanceof File) || arquivo.size === 0 || arquivo.type !== "text/csv") {
      setErros(["Selecione um arquivo CSV de texto (text/csv)."]);
      return;
    }
    if (arquivo.size > LIMITE_CSV_PNCP) {
      setErros(["O arquivo CSV deve ter no máximo 2 MB."]);
      return;
    }

    setEnviando(true);
    try {
      const resposta = await fetch("/api/pncp/conciliacao", { method: "POST", body: arquivo });
      if (resposta.redirected) {
        setErros(["Sua sessão expirou. Entre novamente para enviar o CSV."]);
        return;
      }
      const dados = await resposta.json();
      if (!resposta.ok) {
        setErros([
          dados.erro ?? "Não foi possível conciliar os contratos.",
          ...(dados.erros ?? []).map(({ linha, motivo }: { linha: number; motivo: string }) => `Linha ${linha} · ${motivo}`),
        ]);
        return;
      }
      setResultado(dados);
    } catch {
      setErros(["Não foi possível conciliar os contratos. Tente novamente."]);
    } finally {
      setEnviando(false);
    }
  }

  function baixarCsv() {
    if (!resultado) return;
    const url = URL.createObjectURL(new Blob(["\uFEFF", resultado.csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "conciliacao-pncp.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <>
      <form action="/api/pncp/conciliacao" method="post" onSubmit={enviar} className="px-5 py-4">
        <p className="text-sm text-texto-suave">
          Compare o CSV do sistema de contratos com os registros do seu órgão vinculados ao PNCP.
          A comparação usa a base local, que não guarda a data de publicação. Se faltar um vínculo, confira a publicação no portal do PNCP.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="pncp-csv" className="block text-sm font-medium">Arquivo de contratos (CSV)</label>
            <input
              id="pncp-csv"
              name="arquivo"
              type="file"
              accept="text/csv"
              aria-describedby="pncp-csv-ajuda"
              required
              disabled={enviando}
              onChange={() => { setResultado(null); setErros([]); }}
              className="mt-1.5 block w-full max-w-sm rounded-lg border border-borda-forte px-3 py-2 text-sm"
            />
          </div>
          <button type="submit" disabled={enviando} className="rounded-lg bg-primario px-4 py-2.5 text-sm font-semibold text-white hover:bg-primario-escuro disabled:opacity-60">
            {enviando ? "Conciliando…" : "Conciliar contratos"}
          </button>
        </div>
        <p id="pncp-csv-ajuda" className="mt-2 text-xs text-texto-suave">
          Até 2 MB, em UTF-8. Inclua número do contrato, CNPJ, valor e data de assinatura. Informe a modalidade para o cálculo do prazo.
        </p>
        {erros.length > 0 && (
          <div role="alert" className="mt-3 break-words text-sm text-erro">
            {erros.map((erro) => <p key={erro}>{erro}</p>)}
          </div>
        )}
      </form>
      {resultado && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borda px-5 py-3">
            <p role="status" className="text-sm text-texto-suave">
              {linhas.length === 0 ? "Nenhuma divergência identificada." : `${linhas.length} ocorrência(s) para revisão.`}
            </p>
            <button type="button" onClick={baixarCsv} className="rounded-lg border border-borda-forte px-4 py-2 text-sm font-semibold text-primario hover:bg-primario-suave">
              Baixar CSV
            </button>
          </div>
          {linhas.length > 0 && (
            <Tabela colunas={[{ rotulo: "Contrato" }, { rotulo: "Divergência" }, { rotulo: "ERP" }, { rotulo: "PNCP (base local)" }, { rotulo: "Prazo de publicação" }]}>
              {linhas.map((linha, indice) => (
                <tr key={indice}>
                  <th scope="row" className="px-5 py-3 text-left font-medium">{linha.numero}</th>
                  <td className="px-5 py-3">{linha.divergencia}</td>
                  <td className="px-5 py-3">{linha.erp}</td>
                  <td className="px-5 py-3">{linha.pncp}</td>
                  <td className="px-5 py-3 tabular">{linha.prazo}</td>
                </tr>
              ))}
            </Tabela>
          )}
        </>
      )}
    </>
  );
}
