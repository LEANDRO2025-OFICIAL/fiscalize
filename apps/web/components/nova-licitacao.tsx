"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LIMITE_EDITAL, LIMITE_NUMERO, LIMITE_OBJETO } from "@/lib/licitacao";

const campo = "mt-1.5 w-full rounded-lg border border-borda-forte bg-white px-3 py-2.5 text-sm focus:border-primario focus:outline-none focus:ring-2 focus:ring-primario/25";
const rotulo = "block text-xs font-medium text-texto-suave";
const MODALIDADES = [["pregao", "Pregão"], ["concorrencia", "Concorrência"], ["dispensa", "Dispensa"], ["inexigibilidade", "Inexigibilidade"], ["leilao", "Leilão"]] as const;
const CRITERIOS = [["menor_preco", "Menor preço"], ["melhor_tecnica", "Melhor técnica"], ["maior_lance_oferta", "Maior lance ou oferta"]] as const;
const VAZIO = { numero: "", objeto: "", modalidade: "pregao", criterio: "menor_preco", valorEstimado: "", dataAbertura: "", dataEncerramento: "", edital: "" };

/** Aceita "1.234,56" ou "1234.56"; devolve texto decimal para o servidor validar as casas. */
function normalizarValor(v: string): string {
  const t = v.trim();
  return t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
}

export function NovaLicitacao() {
  const router = useRouter();
  const [f, setF] = useState(VAZIO);
  const [msg, setMsg] = useState<{ tom: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((v) => ({ ...v, [k]: e.target.value }));

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setOcupado(true);
    try {
      const r = await fetch("/api/licitacoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, valorEstimado: normalizarValor(f.valorEstimado), situacao: "aberta" }),
      });
      const j = (await r.json().catch(() => ({}))) as { erro?: string };
      if (!r.ok) return setMsg({ tom: "erro", texto: j.erro ?? "Não foi possível cadastrar a licitação. Tente novamente." });
      setF(VAZIO);
      setMsg({ tom: "ok", texto: "Licitação cadastrada." });
      router.refresh();
    } catch {
      setMsg({ tom: "erro", texto: "Falha de conexão. Verifique a rede e tente novamente." });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <form onSubmit={enviar} className="grid gap-4 px-5 py-4 sm:grid-cols-2">
      <label className={rotulo}>Número
        <input className={campo} required maxLength={LIMITE_NUMERO} value={f.numero} onChange={set("numero")} placeholder="PREGAO 001/2026" />
      </label>
      <label className={rotulo}>Valor estimado (R$)
        <input className={campo} inputMode="decimal" value={f.valorEstimado} onChange={set("valorEstimado")} placeholder="0,00 (opcional)" />
      </label>
      <label className={`${rotulo} sm:col-span-2`}>Objeto
        <textarea className={campo} required rows={3} maxLength={LIMITE_OBJETO} value={f.objeto} onChange={set("objeto")} />
      </label>
      <label className={rotulo}>Modalidade
        <select className={campo} value={f.modalidade} onChange={set("modalidade")}>
          {MODALIDADES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      </label>
      <label className={rotulo}>Critério de julgamento
        <select className={campo} value={f.criterio} onChange={set("criterio")}>
          {CRITERIOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      </label>
      <label className={rotulo}>Abertura
        <input className={campo} type="date" required value={f.dataAbertura} onChange={set("dataAbertura")} />
      </label>
      <label className={rotulo}>Encerramento
        <input className={campo} type="date" required min={f.dataAbertura || undefined} value={f.dataEncerramento} onChange={set("dataEncerramento")} />
      </label>
      <label className={`${rotulo} sm:col-span-2`}>Resumo ou link do edital
        <textarea className={campo} rows={2} maxLength={LIMITE_EDITAL} value={f.edital} onChange={set("edital")} placeholder="Opcional" />
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={ocupado} className="rounded-lg bg-primario px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60">
          {ocupado ? "Salvando..." : "Cadastrar licitação"}
        </button>
        {msg && <p role={msg.tom === "erro" ? "alert" : "status"} className={`text-sm ${msg.tom === "erro" ? "text-red-700" : "text-green-700"}`}>{msg.texto}</p>}
      </div>
    </form>
  );
}
