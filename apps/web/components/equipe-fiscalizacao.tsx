"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const campo = "mt-1.5 w-full rounded-lg border border-borda-forte bg-white px-3 py-2.5 text-sm focus:border-primario focus:outline-none focus:ring-2 focus:ring-primario/25";
export type MembroEquipe = { id: string; funcao: string; rotulo: string; nome: string; matricula: string | null };
export type OpcaoFuncao = { valor: string; rotulo: string };

export function EquipeFiscalizacao({ contratoId, membros, funcoes, podeEditar }: { contratoId: string; membros: MembroEquipe[]; funcoes: OpcaoFuncao[]; podeEditar: boolean }) {
  const router = useRouter();
  const [f, setF] = useState({ funcao: funcoes[0]?.valor ?? "", nome: "", matricula: "" });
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
    if (await chamar(`/api/contratos/${contratoId}/equipe`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) }, "Membro cadastrado.")) setF((v) => ({ ...v, nome: "", matricula: "" }));
  }

  return (
    <div>
      {msg && <p role="status" className={`mx-5 mt-4 rounded-lg px-3 py-2 text-sm ${msg.tom === "ok" ? "bg-sucesso-suave text-sucesso" : "bg-erro-suave text-erro"}`}>{msg.texto}</p>}
      {membros.length === 0 ? (
        <p className="px-5 py-4 text-sm text-texto-suave">Nenhuma equipe cadastrada. A minuta de portaria mantém os campos a preencher.</p>
      ) : (
        <ul className="divide-y divide-borda">
          {membros.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
              <span><span className="font-medium">{m.rotulo}</span> <span className="text-texto-suave">· {m.nome}{m.matricula ? `, matrícula ${m.matricula}` : ""}</span></span>
              {podeEditar && <button disabled={ocupado} onClick={() => void chamar(`/api/contratos/${contratoId}/equipe?membro=${m.id}`, { method: "DELETE" }, "Membro removido.")} aria-label={`Remover ${m.nome}`} className="rounded-lg border border-borda-forte px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60">Remover</button>}
            </li>
          ))}
        </ul>
      )}
      {podeEditar && (
        <form onSubmit={adicionar} className="grid gap-4 border-t border-borda px-5 py-4 sm:grid-cols-[14rem_1fr_10rem_auto] sm:items-end">
          <div><label htmlFor="eq-funcao" className="block text-sm font-medium">Função</label><select id="eq-funcao" value={f.funcao} onChange={(e) => setF((v) => ({ ...v, funcao: e.target.value }))} className={campo}>{funcoes.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</select></div>
          <div><label htmlFor="eq-nome" className="block text-sm font-medium">Nome</label><input id="eq-nome" required maxLength={160} value={f.nome} onChange={(e) => setF((v) => ({ ...v, nome: e.target.value }))} className={campo} /></div>
          <div><label htmlFor="eq-mat" className="block text-sm font-medium">Matrícula</label><input id="eq-mat" maxLength={40} value={f.matricula} onChange={(e) => setF((v) => ({ ...v, matricula: e.target.value }))} className={campo} /></div>
          <button disabled={ocupado} className="rounded-lg bg-primario px-5 py-2.5 text-sm font-semibold text-white hover:bg-primario-escuro disabled:opacity-60">Adicionar</button>
        </form>
      )}
    </div>
  );
}
