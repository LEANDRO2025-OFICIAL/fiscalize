"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ContinuoEntrada } from "@/lib/natureza-contrato";

const campo = "mt-1.5 w-full rounded-lg border border-borda-forte bg-white px-3 py-2.5 text-sm focus:border-primario focus:outline-none focus:ring-2 focus:ring-primario/25";

/** Campos de natureza do contrato que tiram presunções do ciclo: contínuo e reforma de edifício ou de equipamento. */
export function CamposNatureza({ continuo, reforma, aoMudar }: { continuo: ContinuoEntrada; reforma: boolean; aoMudar: (v: { continuo: ContinuoEntrada; reforma: boolean }) => void }) {
  return (
    <>
      <div>
        <label htmlFor="nat-continuo" className="block text-sm font-medium">Serviço ou fornecimento contínuo?</label>
        <select id="nat-continuo" value={continuo} onChange={(e) => aoMudar({ continuo: e.target.value as ContinuoEntrada, reforma })} className={campo}>
          <option value="sim">Sim</option>
          <option value="nao">Não</option>
          <option value="nao_informado">Não informado</option>
        </select>
        <p className="mt-1 text-xs text-texto-suave">Não informado: o sistema presume pela natureza (serviço) e avisa para conferir.</p>
      </div>
      <div className="flex items-start gap-2 pt-7">
        <input id="nat-reforma" type="checkbox" checked={reforma} onChange={(e) => aoMudar({ continuo, reforma: e.target.checked })} className="mt-1 h-4 w-4" />
        <label htmlFor="nat-reforma" className="text-sm font-medium">Reforma de edifício ou de equipamento <span className="block text-xs font-normal text-texto-suave">Define o limite de acréscimos dos aditivos.</span></label>
      </div>
    </>
  );
}

export function NaturezaContrato({ contratoId, continuoInicial, reformaInicial }: { contratoId: string; continuoInicial: ContinuoEntrada; reformaInicial: boolean }) {
  const router = useRouter();
  const [v, setV] = useState({ continuo: continuoInicial, reforma: reformaInicial });
  const [msg, setMsg] = useState<{ tom: "ok" | "erro"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault(); setMsg(null); setOcupado(true);
    try {
      const r = await fetch(`/api/contratos/${contratoId}/natureza`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) });
      const j = (await r.json().catch(() => ({}))) as { erro?: string };
      if (r.ok) { setMsg({ tom: "ok", texto: "Natureza do contrato salva." }); router.refresh(); } else setMsg({ tom: "erro", texto: j.erro ?? "Falha ao salvar." });
    } finally { setOcupado(false); }
  }

  return (
    <form onSubmit={salvar} aria-label="Natureza do contrato" className="mt-6 rounded-card border border-borda bg-white">
      <h2 className="border-b border-borda px-5 py-3 text-sm font-semibold">Natureza do contrato</h2>
      {msg && <p role="status" className={`mx-5 mt-4 rounded-lg px-3 py-2 text-sm ${msg.tom === "ok" ? "bg-sucesso-suave text-sucesso" : "bg-erro-suave text-erro"}`}>{msg.texto}</p>}
      <div className="grid gap-4 px-5 py-4 sm:grid-cols-2">
        <CamposNatureza continuo={v.continuo} reforma={v.reforma} aoMudar={setV} />
        <div className="sm:col-span-2"><button disabled={ocupado} className="rounded-lg bg-primario px-5 py-2.5 text-sm font-semibold text-white hover:bg-primario-escuro disabled:opacity-60">{ocupado ? "Salvando…" : "Salvar natureza"}</button></div>
      </div>
    </form>
  );
}
