"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { formatarCentavos, INDICES_REAJUSTE, type CalculoReajuste } from "@contratacao/domain/src/reajuste";
import { formatarData } from "@/lib/formatar";

const campo = "block w-full rounded-lg border border-borda px-3 py-2 text-sm";
const botao = "self-end rounded-lg bg-primario px-4 py-2 text-sm font-medium text-white disabled:opacity-50";
const link = "font-medium text-primario hover:underline";
const percentual = (valor: string) => Number(valor).toLocaleString("pt-BR", { maximumFractionDigits: 8 }) + "%";

type Registro = CalculoReajuste & { id: string; situacao: "proposto" | "apostilado" };

export function ReajusteContratual({ contratoId, dataBase, primeiraAnualidade, registros }: {
  contratoId: string;
  dataBase: string | null;
  primeiraAnualidade: string | null;
  registros: Registro[];
}) {
  const router = useRouter();
  const [documentoData, setDocumentoData] = useState(dataBase ?? "");
  const [indices, setIndices] = useState({ indice: "IPCA", indiceInicial: "", indiceFinal: "" });
  const [previa, setPrevia] = useState<CalculoReajuste | null>(null);
  const [processando, setProcessando] = useState(false);
  const [mensagem, setMensagem] = useState<{ erro: boolean; texto: string } | null>(null);
  const endpoint = `/api/contratos/${contratoId}/reajustes`;

  async function enviar(acao: "data_base" | "simular" | "propor", dados: object) {
    setProcessando(true);
    setMensagem(null);
    try {
      const resposta = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao, ...dados }),
      });
      const resultado = await resposta.json();
      if (!resposta.ok) throw new Error(resultado.erro ?? "Não foi possível concluir a operação.");
      if (acao === "simular") {
        setPrevia(resultado.calculo);
      } else {
        setMensagem({ erro: false, texto: acao === "data_base" ? "Data-base salva." : "Proposta registrada. A minuta já pode ser baixada." });
        router.refresh();
      }
    } catch (erro) {
      setMensagem({ erro: true, texto: erro instanceof Error ? erro.message : "Não foi possível concluir a operação." });
    } finally {
      setProcessando(false);
    }
  }

  function salvarData(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setPrevia(null);
    void enviar("data_base", { dataBase: documentoData });
  }

  function simular(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setPrevia(null);
    void enviar("simular", indices);
  }

  const dataAlterada = documentoData !== (dataBase ?? "");

  return (
    <div className="space-y-4 p-5">
      <form onSubmit={salvarData} className="flex flex-wrap gap-3">
        <label className="text-sm font-medium">
          Data-base do orçamento
          <input type="date" required className={campo} value={documentoData} disabled={processando}
            onChange={(e) => { setDocumentoData(e.target.value); setPrevia(null); }} />
        </label>
        <button className={botao} disabled={processando || !dataAlterada}>Salvar data-base</button>
      </form>
      {primeiraAnualidade && <p className="text-sm text-texto-suave">Primeira anualidade em {formatarData(primeiraAnualidade)}.</p>}

      {dataBase && (
        <form onSubmit={simular} className="space-y-2">
          <p className="text-sm text-texto-suave">Informe os números-índice do período a reajustar. O fator incide sobre o saldo após as medições aprovadas.</p>
          <fieldset disabled={processando || dataAlterada} className="flex flex-wrap gap-3">
            <label className="text-sm font-medium">
              Índice
              <select className={campo} value={indices.indice}
                onChange={(e) => { setIndices({ ...indices, indice: e.target.value }); setPrevia(null); }}>
                {INDICES_REAJUSTE.map((indice) => <option key={indice}>{indice}</option>)}
              </select>
            </label>
            {(["indiceInicial", "indiceFinal"] as const).map((chave) => (
              <label key={chave} className="text-sm font-medium">
                {chave === "indiceInicial" ? "Número-índice inicial" : "Número-índice final"}
                <input required maxLength={21} inputMode="decimal" className={campo} value={indices[chave]}
                  onChange={(e) => { setIndices({ ...indices, [chave]: e.target.value }); setPrevia(null); }} />
              </label>
            ))}
            <button className={botao}>Simular reajuste</button>
          </fieldset>
        </form>
      )}

      {previa && (
        <div className="space-y-2 rounded-lg border border-borda p-4 text-sm">
          <p className="font-medium">Simulação para a anualidade de {formatarData(previa.anualidade)}</p>
          <p>Variação de {percentual(previa.percentual)}</p>
          <p>Saldo de {formatarCentavos(previa.saldoAnteriorCentavos)} para {formatarCentavos(previa.saldoNovoCentavos)}</p>
          <p>Valor global de {formatarCentavos(previa.valorAnteriorCentavos)} para {formatarCentavos(previa.valorNovoCentavos)}</p>
          <button type="button" className={botao} disabled={processando} onClick={() => {
            setPrevia(null);
            void enviar("propor", { ...indices, previa: JSON.stringify(previa) });
          }}>Gravar proposta</button>
        </div>
      )}
      {mensagem && <p role={mensagem.erro ? "alert" : "status"} className={`text-sm ${mensagem.erro ? "text-erro" : "text-sucesso"}`}>{mensagem.texto}</p>}

      {registros.length > 0 && (
        <ul className="divide-y divide-borda border-t border-borda">
          {registros.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <span>{formatarData(r.anualidade)} · {r.indice} · {percentual(r.percentual)} · {r.situacao === "proposto" ? "Proposto" : "Apostilado"}</span>
              <span className="flex flex-wrap gap-3">
                <a className={link} href={`${endpoint}/${r.id}/apostila?formato=docx`} download>Minuta em Word</a>
                <a className={link} href={`${endpoint}/${r.id}/apostila?formato=md`} download>Minuta em Markdown</a>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
