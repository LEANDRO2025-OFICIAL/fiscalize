"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const campo = "mt-1.5 w-full rounded-lg border border-borda-forte bg-white px-3 py-2.5 text-sm focus:border-primario focus:outline-none focus:ring-2 focus:ring-primario/25";
const br = (d: string) => d.split("-").reverse().join("/");

export function GerirFeriados({ feriados }: { feriados: { id: string; data: string; descricao: string }[] }) {
  const router = useRouter();
  const [f, setF] = useState({ data: "", descricao: "" });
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
    if (await chamar("/api/feriados", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) }, "Feriado cadastrado.")) setF({ data: "", descricao: "" });
  }

  return (
    <div>
      {msg && <p role="status" className={`mx-5 mt-4 rounded-lg px-3 py-2 text-sm ${msg.tom === "ok" ? "bg-sucesso-suave text-sucesso" : "bg-erro-suave text-erro"}`}>{msg.texto}</p>}
      <form onSubmit={adicionar} className="grid gap-4 px-5 py-4 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
        <div><label htmlFor="fe-data" className="block text-sm font-medium">Data</label><input id="fe-data" type="date" required value={f.data} onChange={(e) => setF((v) => ({ ...v, data: e.target.value }))} className={campo} /></div>
        <div><label htmlFor="fe-desc" className="block text-sm font-medium">Descrição</label><input id="fe-desc" required maxLength={120} value={f.descricao} onChange={(e) => setF((v) => ({ ...v, descricao: e.target.value }))} placeholder="Ex.: aniversário do município" className={campo} /></div>
        <button disabled={ocupado} className="rounded-lg bg-primario px-5 py-2.5 text-sm font-semibold text-white hover:bg-primario-escuro disabled:opacity-60">Cadastrar</button>
      </form>
      {feriados.length > 0 && (
        <ul className="divide-y divide-borda border-t border-borda">
          {feriados.map((x) => (
            <li key={x.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
              <span><span className="tabular font-medium">{br(x.data)}</span> <span className="text-texto-suave">· {x.descricao}</span></span>
              <button disabled={ocupado} onClick={() => void chamar(`/api/feriados/${x.id}`, { method: "DELETE" }, "Feriado removido.")} aria-label={`Remover o feriado de ${br(x.data)}`} className="rounded-lg border border-borda-forte px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60">Remover</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
