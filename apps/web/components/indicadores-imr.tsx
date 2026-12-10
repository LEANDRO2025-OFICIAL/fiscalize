"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const campo = "mt-1.5 w-full rounded-lg border border-borda-forte bg-white px-3 py-2.5 text-sm focus:border-primario focus:outline-none focus:ring-2 focus:ring-primario/25";
export type ItemIndicador = { id: string; nome: string; descricao: string | null; meta: string; pesoTexto: string; ativo: boolean; faixas: { ate: number; fator: number }[] };
type LinhaFaixa = { ate: string; fator: string };
const num = (s: string) => (s.trim() === "" ? NaN : Number(s.replace(",", ".")));
const pct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

export function IndicadoresImr({ contratoId, itens, podeEditar }: { contratoId: string; itens: ItemIndicador[]; podeEditar: boolean }) {
  const router = useRouter();
  const vazio = { nome: "", descricao: "", meta: "", peso: "1" };
  const [f, setF] = useState(vazio);
  const [faixas, setFaixas] = useState<LinhaFaixa[]>([{ ate: "70", fator: "0,5" }, { ate: "100", fator: "1" }]);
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
    const corpo = { nome: f.nome, descricao: f.descricao, meta: f.meta, peso: num(f.peso), faixas: faixas.map((l) => ({ ate_percentual_atendido: num(l.ate), fator: num(l.fator) })) };
    if (await chamar(`/api/contratos/${contratoId}/indicadores`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) }, "Indicador cadastrado.")) setF(vazio);
  }

  const alternar = (i: ItemIndicador) => chamar(`/api/contratos/${contratoId}/indicadores?indicador=${i.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ativo: !i.ativo }) }, i.ativo ? "Indicador desativado." : "Indicador ativado.");
  const mudaFaixa = (idx: number, k: keyof LinhaFaixa, v: string) => setFaixas((l) => l.map((x, j) => (j === idx ? { ...x, [k]: v } : x)));

  return (
    <div>
      <p className="px-5 pt-4 text-sm text-texto-suave">Cada faixa vale até o percentual informado (da menor para a maior, a última em 100%). O fator vai de 0 a 1 e multiplica o valor medido na sugestão de glosa. O resultado é só uma sugestão: a decisão é do gestor.</p>
      {msg && <p role="status" className={`mx-5 mt-4 rounded-lg px-3 py-2 text-sm ${msg.tom === "ok" ? "bg-sucesso-suave text-sucesso" : "bg-erro-suave text-erro"}`}>{msg.texto}</p>}
      {itens.length === 0 ? (
        <p className="px-5 py-4 text-sm text-texto-suave">Nenhum indicador cadastrado para este contrato.</p>
      ) : (
        <ul className="divide-y divide-borda">
          {itens.map((i) => (
            <li key={i.id} className="px-5 py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span><span className="font-medium">{i.nome}</span> <span className="text-texto-suave">· peso {i.pesoTexto} · meta: {i.meta}</span></span>
                <span className="font-semibold">{i.ativo ? "Ativo" : "Desativado"}</span>
              </div>
              {i.descricao && <p className="mt-1 text-texto-suave">{i.descricao}</p>}
              <p className="mt-1 text-texto-suave">
                Faixas: {i.faixas.map((x, k) => `até ${pct(x.ate)} = fator ${x.fator.toLocaleString("pt-BR", { maximumFractionDigits: 4 })}`).join("; ")}
              </p>
              {podeEditar && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <button disabled={ocupado} onClick={() => void alternar(i)} className="rounded-lg border border-borda-forte px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60">{i.ativo ? "Desativar" : "Ativar"}</button>
                  <button disabled={ocupado} onClick={() => void chamar(`/api/contratos/${contratoId}/indicadores?indicador=${i.id}`, { method: "DELETE" }, "Indicador removido.")} aria-label={`Remover indicador ${i.nome}`} className="rounded-lg border border-borda-forte px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60">Remover</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {podeEditar && (
        <form onSubmit={adicionar} className="grid gap-4 border-t border-borda px-5 py-4 sm:grid-cols-3">
          <div><label htmlFor="im-nome" className="block text-sm font-medium">Nome do indicador</label><input id="im-nome" required maxLength={160} value={f.nome} onChange={(e) => setF((v) => ({ ...v, nome: e.target.value }))} className={campo} /></div>
          <div><label htmlFor="im-meta" className="block text-sm font-medium">Meta</label><input id="im-meta" required maxLength={400} value={f.meta} onChange={(e) => setF((v) => ({ ...v, meta: e.target.value }))} className={campo} /></div>
          <div><label htmlFor="im-peso" className="block text-sm font-medium">Peso (maior que zero)</label><input id="im-peso" required inputMode="decimal" value={f.peso} onChange={(e) => setF((v) => ({ ...v, peso: e.target.value }))} className={campo} /></div>
          <div className="sm:col-span-3"><label htmlFor="im-desc" className="block text-sm font-medium">Descrição (opcional)</label><input id="im-desc" maxLength={1000} value={f.descricao} onChange={(e) => setF((v) => ({ ...v, descricao: e.target.value }))} className={campo} /></div>
          <fieldset className="sm:col-span-3">
            <legend className="text-sm font-medium">Faixas de desempenho</legend>
            {faixas.map((l, idx) => (
              <div key={idx} className="mt-2 flex flex-wrap items-end gap-3">
                <div><label htmlFor={`im-ate-${idx}`} className="block text-xs text-texto-suave">Até (% atendido)</label><input id={`im-ate-${idx}`} required inputMode="decimal" value={l.ate} onChange={(e) => mudaFaixa(idx, "ate", e.target.value)} className={campo} /></div>
                <div><label htmlFor={`im-fator-${idx}`} className="block text-xs text-texto-suave">Fator (0 a 1)</label><input id={`im-fator-${idx}`} required inputMode="decimal" value={l.fator} onChange={(e) => mudaFaixa(idx, "fator", e.target.value)} className={campo} /></div>
                {faixas.length > 1 && <button type="button" onClick={() => setFaixas((x) => x.filter((_, j) => j !== idx))} aria-label={`Remover faixa ${idx + 1}`} className="rounded-lg border border-borda-forte px-3 py-2.5 text-xs font-semibold hover:bg-slate-50">Remover faixa</button>}
              </div>
            ))}
            <button type="button" onClick={() => setFaixas((x) => [...x, { ate: "", fator: "" }])} className="mt-3 rounded-lg border border-borda-forte px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">Adicionar faixa</button>
          </fieldset>
          <div className="sm:col-span-3"><button disabled={ocupado} className="rounded-lg bg-primario px-5 py-2.5 text-sm font-semibold text-white hover:bg-primario-escuro disabled:opacity-60">Adicionar indicador</button></div>
        </form>
      )}
    </div>
  );
}
