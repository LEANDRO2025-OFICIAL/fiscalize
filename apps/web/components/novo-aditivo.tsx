"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { ROTULOS_TIPO_ADITIVO, type ResultadoLimite } from "@contratacao/domain/src/aditivos";
import { TIPOS_TERMO } from "@contratacao/domain/src/aditivos/termo";
import { formatarData, formatarMoeda } from "@/lib/formatar";

const campo = "mt-1.5 w-full rounded-lg border border-borda-forte bg-white px-3 py-2.5 text-sm focus:border-primario focus:outline-none focus:ring-2 focus:ring-primario/25";
const botao = "rounded-lg bg-primario px-5 py-2.5 text-sm font-semibold text-white hover:bg-primario-escuro disabled:opacity-60";
const inicial = { tipo: "prazo", situacao: "proposto", justificativa: "", acrescimo: "", supressao: "", novaDataFim: "", dataAssinatura: "" };
type Previa = { numero: number; calculo: ResultadoLimite; alerta: string | null; previa: string; vigenciaResultante: string };

function centavos(valor: string) {
  if (!valor) return 0;
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(valor)) return null;
  const [inteiro, fracao = ""] = valor.split(/[.,]/);
  return Number(inteiro + fracao.padEnd(2, "0"));
}

export function NovoAditivo({ contratoId, limiteDecenalFim, proposta }: {
  contratoId: string;
  limiteDecenalFim?: string | undefined;
  proposta?: { id: string };
}) {
  const router = useRouter();
  const id = useId();
  const [f, setF] = useState(inicial);
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [msg, setMsg] = useState<{ erro: boolean; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setF({ ...f, [k]: e.target.value });
    setPrevia(null);
    setMsg(null);
  };

  const temPrazo = f.tipo !== "valor";
  const temValor = f.tipo !== "prazo";
  const formalizado = !!proposta || f.situacao === "formalizado";
  const passaDecenal = temPrazo && !!limiteDecenalFim && f.novaDataFim > limiteDecenalFim;

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupado) return;
    const acrescimoCentavos = temValor ? centavos(f.acrescimo) : 0;
    const supressaoCentavos = temValor ? centavos(f.supressao) : 0;
    if (acrescimoCentavos === null || supressaoCentavos === null) {
      setMsg({ erro: true, texto: "Informe os valores sem separador de milhar, com até duas casas decimais." });
      return;
    }
    setMsg(null);
    setOcupado(true);
    try {
      const r = await fetch(`/api/contratos/${contratoId}/aditivos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: previa ? "registrar" : "simular", previa: previa?.previa,
          ...(proposta ? { propostaId: proposta.id, dataAssinatura: f.dataAssinatura } : {
            tipo: f.tipo, situacao: f.situacao, justificativa: f.justificativa,
            acrescimoCentavos, supressaoCentavos,
            novaDataFim: temPrazo ? f.novaDataFim || null : null,
            dataAssinatura: formalizado ? f.dataAssinatura : null,
          }),
        }),
      });
      if (!r.ok) {
        const { erro } = await r.json().catch(() => ({})) as { erro?: string };
        setPrevia(null);
        setMsg({ erro: true, texto: erro ?? "Falha ao processar aditivo." });
        return;
      }
      const resultado = await r.json() as Previa;
      if (!previa) {
        setPrevia(resultado);
        return;
      }
      setMsg({ erro: false, texto: `Aditivo nº ${resultado.numero} registrado.${resultado.alerta ? " " + resultado.alerta : ""}` });
      setPrevia(null);
      setF(inicial);
      router.refresh();
    } catch {
      setMsg({ erro: true, texto: "Falha de comunicação ao processar o aditivo." });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <form onSubmit={enviar} className="px-5 py-4">
      <fieldset disabled={ocupado} className="grid gap-4 sm:grid-cols-2">
        {msg && <p role={msg.erro ? "alert" : "status"} className="sm:col-span-2 text-sm">{msg.texto}</p>}
        {!proposta && <>
          <label htmlFor={id + "-tipo"} className="text-sm font-medium">
            Tipo
            <select id={id + "-tipo"} value={f.tipo} onChange={set("tipo")} className={campo}>
              {TIPOS_TERMO.map((tipo) => <option key={tipo} value={tipo}>{ROTULOS_TIPO_ADITIVO[tipo]}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">
            Situação
            <select value={f.situacao} onChange={set("situacao")} className={campo}>
              <option value="proposto">Proposto</option>
              <option value="formalizado">Formalizado</option>
            </select>
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Justificativa
            <textarea required maxLength={4000} rows={3} value={f.justificativa} onChange={set("justificativa")} className={campo} />
          </label>
          {temValor && (
            <>
              <label className="text-sm font-medium">
                Acréscimo (R$)
                <input inputMode="decimal" maxLength={16} value={f.acrescimo} onChange={set("acrescimo")} placeholder="0,00" className={campo} />
              </label>
              <label className="text-sm font-medium">
                Supressão (R$)
                <input inputMode="decimal" maxLength={16} value={f.supressao} onChange={set("supressao")} placeholder="0,00" className={campo} />
              </label>
            </>
          )}
          {temPrazo && <label className="text-sm font-medium">Nova data de fim da vigência
            <input type="date" required={f.tipo !== "qualitativo"} value={f.novaDataFim} onChange={set("novaDataFim")} className={campo} />
          </label>}
        </>}
        {formalizado && <label className="text-sm font-medium">Data de assinatura do aditivo
          <input type="date" required value={f.dataAssinatura} onChange={set("dataAssinatura")} className={campo} />
        </label>}
        {passaDecenal && <p role="alert" className="sm:col-span-2 text-sm text-alerta">O prazo informado ultrapassa a vigência máxima decenal estimada (art. 107 da Lei 14.133/2021), de {formatarData(limiteDecenalFim)}. O sistema não bloqueia.</p>}
        {previa && (
          <div role="status" className="sm:col-span-2 space-y-1 rounded-lg border border-borda p-3 text-sm">
            <strong>Simulação do aditivo nº {previa.numero}</strong>
            <p>Acréscimos acumulados: {formatarMoeda(previa.calculo.acrescimos)} ({previa.calculo.percAcrescimo.toLocaleString("pt-BR")}% de {previa.calculo.limiteAcrescimo}%)</p>
            <p>Supressões acumuladas: {formatarMoeda(previa.calculo.supressoes)} ({previa.calculo.percSupressao.toLocaleString("pt-BR")}% de {previa.calculo.limiteSupressao}%)</p>
            <p>Fim da vigência após o registro: {formatarData(previa.vigenciaResultante)}</p>
            {previa.alerta && <p className="font-semibold text-alerta">{previa.alerta}</p>}
          </div>
        )}
        <div className="sm:col-span-2">
          <button className={botao}>{ocupado ? "Processando…" : previa ? proposta ? "Confirmar formalização" : "Registrar aditivo" : "Simular impacto"}</button>
        </div>
      </fieldset>
    </form>
  );
}
