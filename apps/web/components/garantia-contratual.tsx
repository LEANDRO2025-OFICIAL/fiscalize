"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const campo = "mt-1.5 w-full rounded-lg border border-borda-forte bg-white px-3 py-2.5 text-sm focus:border-primario focus:outline-none focus:ring-2 focus:ring-primario/25";
export type ItemGarantia = { id: string; rotuloModalidade: string; valorTexto: string; percentualTexto: string | null; emissor: string | null; numeroDocumento: string | null; inicio: string; vencimento: string; situacao: string; rotuloSituacao: string; avisoFimContrato: boolean };
export type OpcaoModalidade = { valor: string; rotulo: string };

const dataBR = (d: string) => d.split("-").reverse().join("/");

export function GarantiaContratual({ contratoId, itens, modalidades, podeEditar }: { contratoId: string; itens: ItemGarantia[]; modalidades: OpcaoModalidade[]; podeEditar: boolean }) {
  const router = useRouter();
  const [f, setF] = useState({ modalidade: modalidades[0]?.valor ?? "", valor: "", emissor: "", numeroDocumento: "", inicio: "", vencimento: "" });
  const [msg, setMsg] = useState<{ tom: "ok" | "erro"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function chamar(url: string, init: RequestInit, sucesso: string) {
    setMsg(null); setOcupado(true);
    try {
      const r = await fetch(url, init);
      const j = (await r.json().catch(() => ({}))) as { erro?: string };
      if (r.ok) { setMsg({ tom: "ok", texto: sucesso }); router.refresh(); return true; }
      setMsg({ tom: "erro", texto: j.erro ?? "Falha na operação." });
      return false;
    } finally { setOcupado(false); }
  }

  async function adicionar(e: React.FormEvent) {
    e.preventDefault();
    if (await chamar(`/api/contratos/${contratoId}/garantias`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) }, "Garantia cadastrada.")) setF((v) => ({ ...v, valor: "", emissor: "", numeroDocumento: "" }));
  }

  const mudar = (id: string, situacao: string) => chamar(`/api/contratos/${contratoId}/garantias?garantia=${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ situacao }) }, "Situação atualizada.");

  return (
    <div>
      {msg && <p role="status" className={`mx-5 mt-4 rounded-lg px-3 py-2 text-sm ${msg.tom === "ok" ? "bg-sucesso-suave text-sucesso" : "bg-erro-suave text-erro"}`}>{msg.texto}</p>}
      {itens.length === 0 ? (
        <p className="px-5 py-4 text-sm text-texto-suave">Nenhuma garantia cadastrada para este contrato.</p>
      ) : (
        <ul className="divide-y divide-borda">
          {itens.map((g) => (
            <li key={g.id} className="px-5 py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  <span className="font-medium">{g.rotuloModalidade}</span>{" "}
                  <span className="text-texto-suave">· {g.valorTexto}{g.percentualTexto ? ` (${g.percentualTexto} do valor global, informativo)` : ""}</span>
                </span>
                <span className="font-semibold">{g.rotuloSituacao}</span>
              </div>
              <p className="mt-1 text-texto-suave">
                {dataBR(g.inicio)} a {dataBR(g.vencimento)}{g.emissor ? ` · ${g.emissor}` : ""}{g.numeroDocumento ? ` · documento ${g.numeroDocumento}` : ""}
              </p>
              {g.avisoFimContrato && <p className="mt-1 font-medium text-erro">Garantia vence antes do fim do contrato.</p>}
              {podeEditar && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {(["vigente", "liberada", "executada"] as const).filter((s) => s !== g.situacao).map((s) => (
                    <button key={s} disabled={ocupado} onClick={() => void mudar(g.id, s)} className="rounded-lg border border-borda-forte px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60">Marcar como {s === "vigente" ? "vigente" : s === "liberada" ? "liberada" : "executada"}</button>
                  ))}
                  <button disabled={ocupado} onClick={() => void chamar(`/api/contratos/${contratoId}/garantias?garantia=${g.id}`, { method: "DELETE" }, "Garantia removida.")} aria-label={`Remover garantia ${g.rotuloModalidade}`} className="rounded-lg border border-borda-forte px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60">Remover</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {podeEditar && (
        <form onSubmit={adicionar} className="grid gap-4 border-t border-borda px-5 py-4 sm:grid-cols-3">
          <div><label htmlFor="ga-mod" className="block text-sm font-medium">Modalidade</label><select id="ga-mod" value={f.modalidade} onChange={(e) => setF((v) => ({ ...v, modalidade: e.target.value }))} className={campo}>{modalidades.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</select></div>
          <div><label htmlFor="ga-valor" className="block text-sm font-medium">Valor (R$)</label><input id="ga-valor" required inputMode="decimal" value={f.valor} onChange={(e) => setF((v) => ({ ...v, valor: e.target.value }))} className={campo} /></div>
          <div><label htmlFor="ga-emissor" className="block text-sm font-medium">Emissor (opcional)</label><input id="ga-emissor" maxLength={160} value={f.emissor} onChange={(e) => setF((v) => ({ ...v, emissor: e.target.value }))} className={campo} /></div>
          <div><label htmlFor="ga-doc" className="block text-sm font-medium">Número do documento (opcional)</label><input id="ga-doc" maxLength={80} value={f.numeroDocumento} onChange={(e) => setF((v) => ({ ...v, numeroDocumento: e.target.value }))} className={campo} /></div>
          <div><label htmlFor="ga-ini" className="block text-sm font-medium">Início</label><input id="ga-ini" type="date" required value={f.inicio} onChange={(e) => setF((v) => ({ ...v, inicio: e.target.value }))} className={campo} /></div>
          <div><label htmlFor="ga-venc" className="block text-sm font-medium">Vencimento</label><input id="ga-venc" type="date" required value={f.vencimento} onChange={(e) => setF((v) => ({ ...v, vencimento: e.target.value }))} className={campo} /></div>
          <div className="sm:col-span-3"><button disabled={ocupado} className="rounded-lg bg-primario px-5 py-2.5 text-sm font-semibold text-white hover:bg-primario-escuro disabled:opacity-60">Adicionar garantia</button></div>
        </form>
      )}
    </div>
  );
}
