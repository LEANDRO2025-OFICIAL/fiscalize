"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const campo = "mt-1.5 w-full rounded-lg border border-borda-forte bg-white px-3 py-2.5 text-sm focus:border-primario focus:outline-none focus:ring-2 focus:ring-primario/25";
type Nivel = "baixo" | "medio" | "alto" | "critico";
export type CelulaMapaRisco = { probabilidade: number; impacto: number; nivel: Nivel; quantidade: number };
export type ItemRisco = { id: string; descricao: string; causa: string | null; consequencia: string | null; probabilidade: number; impacto: number; rotuloNivel: string; nivel: Nivel; rotuloAlocacao: string; resposta: string | null; responsavel: string | null; situacao: string; rotuloSituacao: string };
export type OpcaoRisco = { valor: string; rotulo: string };

const COR_NIVEL: Record<Nivel, string> = { baixo: "bg-emerald-100 text-emerald-900", medio: "bg-amber-100 text-amber-900", alto: "bg-orange-200 text-orange-900", critico: "bg-red-200 text-red-900" };
const ROTULO_NIVEL: Record<Nivel, string> = { baixo: "baixo", medio: "médio", alto: "alto", critico: "crítico" };

export function RiscosExecucao({ contratoId, itens, mapa, alocacoes, situacoes, podeGerir, podeAtualizar }: { contratoId: string; itens: ItemRisco[]; mapa: CelulaMapaRisco[][]; alocacoes: OpcaoRisco[]; situacoes: OpcaoRisco[]; podeGerir: boolean; podeAtualizar: boolean }) {
  const router = useRouter();
  const [f, setF] = useState({ descricao: "", causa: "", consequencia: "", probabilidade: "3", impacto: "3", alocacao: alocacoes[0]?.valor ?? "", resposta: "", responsavel: "" });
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
    const corpo = { ...f, probabilidade: Number(f.probabilidade), impacto: Number(f.impacto) };
    if (await chamar(`/api/contratos/${contratoId}/riscos`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) }, "Risco cadastrado.")) setF((v) => ({ ...v, descricao: "", causa: "", consequencia: "", resposta: "", responsavel: "" }));
  }

  const mudarSituacao = (id: string, situacao: string) => chamar(`/api/contratos/${contratoId}/riscos?risco=${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ situacao }) }, "Situação atualizada.");
  const numeros = [1, 2, 3, 4, 5];

  return (
    <div>
      {msg && <p role="status" className={`mx-5 mt-4 rounded-lg px-3 py-2 text-sm ${msg.tom === "ok" ? "bg-sucesso-suave text-sucesso" : "bg-erro-suave text-erro"}`}>{msg.texto}</p>}
      <div className="px-5 pt-4">
        <table className="text-center text-xs" aria-label="Mapa de calor dos riscos: probabilidade por impacto">
          <caption className="pb-2 text-left text-sm text-texto-suave">Mapa de calor (probabilidade nas linhas, impacto nas colunas). O número é a quantidade de riscos não encerrados.</caption>
          <tbody>
            {mapa.map((linha) => (
              <tr key={linha[0]!.probabilidade}>
                <th scope="row" className="pr-2 text-right font-medium text-texto-suave">P{linha[0]!.probabilidade}</th>
                {linha.map((c) => (
                  <td key={c.impacto} title={`Probabilidade ${c.probabilidade}, impacto ${c.impacto}: ${ROTULO_NIVEL[c.nivel]}`} className={`h-9 w-11 border border-white font-semibold ${COR_NIVEL[c.nivel]}`}>
                    {c.quantidade > 0 ? c.quantidade : ""}
                    <span className="sr-only">{`Probabilidade ${c.probabilidade}, impacto ${c.impacto}, nível ${ROTULO_NIVEL[c.nivel]}, ${c.quantidade} riscos`}</span>
                  </td>
                ))}
              </tr>
            ))}
            <tr><td />{numeros.map((i) => <th key={i} scope="col" className="pt-1 font-medium text-texto-suave">I{i}</th>)}</tr>
          </tbody>
        </table>
      </div>
      {itens.length === 0 ? (
        <p className="px-5 py-4 text-sm text-texto-suave">Nenhum risco cadastrado para este contrato.</p>
      ) : (
        <ul className="mt-3 divide-y divide-borda border-t border-borda">
          {itens.map((r) => (
            <li key={r.id} className="px-5 py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-medium">{r.descricao}</span>
                <span className="flex items-center gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${COR_NIVEL[r.nivel]}`}>Nível {r.rotuloNivel.toLowerCase()} (P{r.probabilidade} x I{r.impacto})</span>
                  <span className="font-semibold">{r.rotuloSituacao}</span>
                </span>
              </div>
              <p className="mt-1 text-texto-suave">Alocação: {r.rotuloAlocacao}{r.responsavel ? ` · Responsável: ${r.responsavel}` : ""}</p>
              {r.causa && <p className="mt-1 text-texto-suave">Causa: {r.causa}</p>}
              {r.consequencia && <p className="mt-1 text-texto-suave">Consequência: {r.consequencia}</p>}
              {r.resposta && <p className="mt-1">Resposta: {r.resposta}</p>}
              {podeAtualizar && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {situacoes.filter((s) => s.valor !== r.situacao).map((s) => (
                    <button key={s.valor} disabled={ocupado} onClick={() => void mudarSituacao(r.id, s.valor)} className="rounded-lg border border-borda-forte px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60">Marcar como {s.rotulo.toLowerCase()}</button>
                  ))}
                  {podeGerir && <button disabled={ocupado} onClick={() => void chamar(`/api/contratos/${contratoId}/riscos?risco=${r.id}`, { method: "DELETE" }, "Risco removido.")} aria-label={`Remover risco ${r.descricao}`} className="rounded-lg border border-borda-forte px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60">Remover</button>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {podeGerir && (
        <form onSubmit={adicionar} className="grid gap-4 border-t border-borda px-5 py-4 sm:grid-cols-3">
          <div className="sm:col-span-3"><label htmlFor="ri-desc" className="block text-sm font-medium">Descrição do risco</label><input id="ri-desc" required maxLength={500} value={f.descricao} onChange={(e) => setF((v) => ({ ...v, descricao: e.target.value }))} className={campo} /></div>
          <div><label htmlFor="ri-causa" className="block text-sm font-medium">Causa (opcional)</label><input id="ri-causa" maxLength={1000} value={f.causa} onChange={(e) => setF((v) => ({ ...v, causa: e.target.value }))} className={campo} /></div>
          <div className="sm:col-span-2"><label htmlFor="ri-cons" className="block text-sm font-medium">Consequência (opcional)</label><input id="ri-cons" maxLength={1000} value={f.consequencia} onChange={(e) => setF((v) => ({ ...v, consequencia: e.target.value }))} className={campo} /></div>
          <div><label htmlFor="ri-prob" className="block text-sm font-medium">Probabilidade (1 a 5)</label><select id="ri-prob" value={f.probabilidade} onChange={(e) => setF((v) => ({ ...v, probabilidade: e.target.value }))} className={campo}>{numeros.map((n) => <option key={n} value={n}>{n}</option>)}</select></div>
          <div><label htmlFor="ri-imp" className="block text-sm font-medium">Impacto (1 a 5)</label><select id="ri-imp" value={f.impacto} onChange={(e) => setF((v) => ({ ...v, impacto: e.target.value }))} className={campo}>{numeros.map((n) => <option key={n} value={n}>{n}</option>)}</select></div>
          <div><label htmlFor="ri-aloc" className="block text-sm font-medium">Alocação</label><select id="ri-aloc" value={f.alocacao} onChange={(e) => setF((v) => ({ ...v, alocacao: e.target.value }))} className={campo}>{alocacoes.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</select></div>
          <div className="sm:col-span-2"><label htmlFor="ri-resp" className="block text-sm font-medium">Resposta ao risco (opcional)</label><input id="ri-resp" maxLength={1000} value={f.resposta} onChange={(e) => setF((v) => ({ ...v, resposta: e.target.value }))} className={campo} /></div>
          <div><label htmlFor="ri-rsp" className="block text-sm font-medium">Responsável (opcional)</label><input id="ri-rsp" maxLength={160} value={f.responsavel} onChange={(e) => setF((v) => ({ ...v, responsavel: e.target.value }))} className={campo} /></div>
          <div className="sm:col-span-3"><button disabled={ocupado} className="rounded-lg bg-primario px-5 py-2.5 text-sm font-semibold text-white hover:bg-primario-escuro disabled:opacity-60">Adicionar risco</button></div>
        </form>
      )}
    </div>
  );
}
