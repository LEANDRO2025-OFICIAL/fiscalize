"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const campo = "w-24 rounded-lg border border-borda-forte bg-white px-2 py-1.5 text-sm focus:border-primario focus:outline-none focus:ring-2 focus:ring-primario/25";
export type LinhaImr = { indicadorId: string; nome: string; meta: string; pesoTexto: string; percentualAtendido: number | null; observacao: string | null; fatorTexto: string | null };

export function ApuracaoImr({ medicaoId, linhas, podeLancar, fatorGlobalTexto, glosaTexto, textoSugestao }: { medicaoId: string; linhas: LinhaImr[]; podeLancar: boolean; fatorGlobalTexto: string | null; glosaTexto: string | null; textoSugestao: string }) {
  const router = useRouter();
  const [valores, setValores] = useState<Record<string, { pct: string; obs: string }>>(() => Object.fromEntries(linhas.map((l) => [l.indicadorId, { pct: l.percentualAtendido === null ? "" : String(l.percentualAtendido).replace(".", ","), obs: l.observacao ?? "" }])));
  const [msg, setMsg] = useState<{ tom: "ok" | "erro"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function chamar(url: string, init: RequestInit, sucesso: string) {
    setMsg(null); setOcupado(true);
    try {
      const r = await fetch(url, init);
      const j = (await r.json().catch(() => ({}))) as { erro?: string };
      if (r.ok) { setMsg({ tom: "ok", texto: sucesso }); router.refresh(); return; }
      setMsg({ tom: "erro", texto: j.erro ?? "Falha na operação." });
    } finally { setOcupado(false); }
  }

  const lancar = (l: LinhaImr) => chamar(`/api/medicoes/${medicaoId}/indicadores`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ indicadorId: l.indicadorId, percentualAtendido: valores[l.indicadorId]?.pct ?? "", observacao: valores[l.indicadorId]?.obs ?? "" }) }, "Apuração registrada.");

  if (linhas.length === 0) return <p className="px-5 py-4 text-sm text-texto-suave">Este contrato não tem indicadores ativos do IMR.</p>;
  return (
    <div>
      {msg && <p role="status" className={`mx-5 mt-4 rounded-lg px-3 py-2 text-sm ${msg.tom === "ok" ? "bg-sucesso-suave text-sucesso" : "bg-erro-suave text-erro"}`}>{msg.texto}</p>}
      <ul className="divide-y divide-borda">
        {linhas.map((l) => (
          <li key={l.indicadorId} className="px-5 py-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span><span className="font-medium">{l.nome}</span> <span className="text-texto-suave">· peso {l.pesoTexto} · meta: {l.meta}</span></span>
              <span className="font-semibold">{l.fatorTexto ? `Fator ${l.fatorTexto}` : "Sem apuração"}</span>
            </div>
            {podeLancar ? (
              <div className="mt-2 flex flex-wrap items-end gap-2">
                <div><label htmlFor={`ap-${l.indicadorId}`} className="block text-xs text-texto-suave">% atendido (0 a 100)</label><input id={`ap-${l.indicadorId}`} inputMode="decimal" value={valores[l.indicadorId]?.pct ?? ""} onChange={(e) => setValores((v) => ({ ...v, [l.indicadorId]: { pct: e.target.value, obs: v[l.indicadorId]?.obs ?? "" } }))} className={campo} /></div>
                <div className="min-w-48 flex-1"><label htmlFor={`ob-${l.indicadorId}`} className="block text-xs text-texto-suave">Observação (opcional)</label><input id={`ob-${l.indicadorId}`} maxLength={1000} value={valores[l.indicadorId]?.obs ?? ""} onChange={(e) => setValores((v) => ({ ...v, [l.indicadorId]: { pct: v[l.indicadorId]?.pct ?? "", obs: e.target.value } }))} className={`${campo} w-full`} /></div>
                <button disabled={ocupado} onClick={() => void lancar(l)} className="rounded-lg bg-primario px-3 py-2 text-xs font-semibold text-white hover:bg-primario-escuro disabled:opacity-60">Lançar</button>
                {l.fatorTexto && <button disabled={ocupado} onClick={() => void chamar(`/api/medicoes/${medicaoId}/indicadores?indicador=${l.indicadorId}`, { method: "DELETE" }, "Apuração removida.")} aria-label={`Remover apuração de ${l.nome}`} className="rounded-lg border border-borda-forte px-3 py-2 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60">Remover</button>}
              </div>
            ) : (
              l.percentualAtendido !== null && <p className="mt-1 text-texto-suave">{l.percentualAtendido.toLocaleString("pt-BR")}% atendido{l.observacao ? ` · ${l.observacao}` : ""}</p>
            )}
          </li>
        ))}
      </ul>
      <div className="border-t border-borda px-5 py-4 text-sm">
        {fatorGlobalTexto && glosaTexto ? (
          <>
            <p>Fator global do IMR: <span className="font-semibold">{fatorGlobalTexto}</span></p>
            <p className="mt-1">Glosa IMR sugerida: <span className="font-semibold">{glosaTexto}</span></p>
          </>
        ) : <p className="text-texto-suave">Lance a apuração de ao menos um indicador para ver a sugestão.</p>}
        <p className="mt-2 text-xs text-texto-suave">{textoSugestao}. Não altera o valor da medição nem a glosa já registrada.</p>
      </div>
    </div>
  );
}
