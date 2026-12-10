"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CSV_MODELO, lerNumero, lerPlanilhaCsv, type ErroLinha } from "@contratacao/domain/src/orcamento-obra";
import { hojeISO } from "@contratacao/domain/src/hoje";

const campo = "mt-1.5 w-full rounded-lg border border-borda-forte bg-white px-3 py-2 text-sm focus:border-primario focus:outline-none focus:ring-2 focus:ring-primario/25";
const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const aviso = (m: string | null) => m && <p role="status" className="mt-3 rounded-lg bg-erro-suave px-3 py-2 text-sm text-erro">{m}</p>;

interface Linha { descricao: string; unidade: string; quantidade: string; valorUnitario: string }

export function EditorItens({ contratoId, valorGlobal, itens }: { contratoId: string; valorGlobal: number; itens: Linha[] }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [linhas, setLinhas] = useState<Linha[]>(itens);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [errosCsv, setErrosCsv] = useState<ErroLinha[]>([]);
  // Aceita "1.234,56" e "12.5": o parser antigo tirava todo ponto e lia 12.5 como 125.
  const num = (s: string) => { const n = lerNumero(s); return Number.isFinite(n) ? n : 0; };
  const decimal = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 6, useGrouping: false });

  async function importar(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    e.target.value = "";
    if (!arquivo) return;
    setErro(null);
    if (arquivo.size > 512 * 1024) { setErrosCsv([]); return setErro("Arquivo grande demais (máximo de 512 KB)."); }
    const { itens: lidos, erros } = lerPlanilhaCsv(await arquivo.text());
    setErrosCsv(erros);
    if (lidos.length) setLinhas(lidos.map((i) => ({ descricao: i.descricao, unidade: i.unidade, quantidade: decimal(i.quantidade), valorUnitario: decimal(i.valorUnitario) })));
  }
  const total = linhas.reduce((s, l) => s + num(l.quantidade) * num(l.valorUnitario), 0);
  const edita = (i: number, k: keyof Linha, v: string) => setLinhas((ls) => ls.map((l, n) => (n === i ? { ...l, [k]: v } : l)));

  async function salvar() {
    setErro(null); setOcupado(true);
    const r = await fetch(`/api/contratos/${contratoId}/itens`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ itens: linhas.map((l) => ({ ...l, quantidade: num(l.quantidade), valorUnitario: num(l.valorUnitario) })) }) });
    const j = await r.json().catch(() => ({}));
    setOcupado(false);
    if (!r.ok) return setErro(j.erro ?? "Falha ao salvar.");
    setAberto(false); router.refresh();
  }

  if (!aberto) return <div className="border-t border-borda px-5 py-3"><button onClick={() => setAberto(true)} className="text-sm font-semibold text-primario hover:underline">Editar itens</button></div>;
  return (
    <div className="space-y-3 border-t border-borda p-5">
      {linhas.map((l, i) => (
        <div key={i} className="grid grid-cols-12 gap-2">
          <input aria-label="Descrição" value={l.descricao} onChange={(e) => edita(i, "descricao", e.target.value)} placeholder="Descrição" className={`${campo} col-span-12 mt-0 sm:col-span-5`} />
          <input aria-label="Unidade" value={l.unidade} onChange={(e) => edita(i, "unidade", e.target.value)} placeholder="un" className={`${campo} col-span-3 mt-0 sm:col-span-1`} />
          <input aria-label="Quantidade" inputMode="decimal" value={l.quantidade} onChange={(e) => edita(i, "quantidade", e.target.value)} placeholder="Qtd." className={`${campo} col-span-4 mt-0 sm:col-span-2`} />
          <input aria-label="Valor unitário" inputMode="decimal" value={l.valorUnitario} onChange={(e) => edita(i, "valorUnitario", e.target.value)} placeholder="Unitário" className={`${campo} col-span-4 mt-0 sm:col-span-3`} />
          <button type="button" aria-label="Remover item" onClick={() => setLinhas((ls) => ls.filter((_, n) => n !== i))} disabled={linhas.length === 1} className="col-span-1 rounded-lg text-texto-suave hover:text-erro disabled:opacity-30">✕</button>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" onClick={() => setLinhas((ls) => [...ls, { descricao: "", unidade: "un", quantidade: "1", valorUnitario: "0" }])} className="text-sm font-semibold text-primario hover:underline">+ Adicionar item</button>
        <label className="cursor-pointer text-sm font-semibold text-primario hover:underline">
          Importar planilha (CSV)
          <input type="file" accept=".csv,text/csv,text/plain" onChange={importar} className="sr-only" />
        </label>
        <a href={`data:text/csv;charset=utf-8,${encodeURIComponent("\uFEFF" + CSV_MODELO)}`} download="planilha-modelo.csv" className="text-sm text-texto-suave hover:underline">Baixar modelo</a>
      </div>
      <p className="text-xs text-texto-suave">A planilha substitui os itens da tela; nada é gravado até clicar em Salvar itens. Colunas: código (opcional), descrição, unidade, quantidade e preço unitário, separadas por ponto e vírgula, vírgula ou TAB.</p>
      {errosCsv.length > 0 && (
        <div role="status" className="rounded-lg bg-alerta-suave px-3 py-2 text-sm text-alerta">
          <p className="font-semibold">{errosCsv.length} linha(s) da planilha com problema (as demais foram carregadas):</p>
          {errosCsv.slice(0, 10).map((x, n) => <p key={n}>{x.linha ? `Linha ${x.linha}, ` : ""}{x.campo}: {x.mensagem}</p>)}
          {errosCsv.length > 10 && <p>e mais {errosCsv.length - 10}.</p>}
        </div>
      )}
      <p className={`tabular text-sm ${Math.abs(total - valorGlobal) < 0.01 ? "text-sucesso" : "text-alerta"}`}>
        Total dos itens: {moeda(total)} · valor global: {moeda(valorGlobal)}{Math.abs(total - valorGlobal) >= 0.01 && ` · diferença de ${moeda(total - valorGlobal)}`}
      </p>
      {aviso(erro)}
      <div className="flex gap-3">
        <button disabled={ocupado} onClick={salvar} className="rounded-lg bg-primario px-4 py-2 text-sm font-semibold text-white hover:bg-primario-escuro disabled:opacity-60">{ocupado ? "Salvando…" : "Salvar itens"}</button>
        <button onClick={() => { setAberto(false); setLinhas(itens); setErro(null); setErrosCsv([]); }} className="rounded-lg border border-borda-forte px-4 py-2 text-sm font-semibold hover:bg-slate-50">Cancelar</button>
      </div>
    </div>
  );
}

export function DesignarFiscal({ contratoId, fiscais, atualId }: { contratoId: string; fiscais: { id: string; nome: string }[]; atualId: string | null }) {
  const router = useRouter();
  const [fiscalId, setFiscalId] = useState(atualId ?? fiscais[0]?.id ?? "");
  const [portaria, setPortaria] = useState("");
  const [dataInicio, setDataInicio] = useState(hojeISO());
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault(); setErro(null); setOcupado(true);
    const r = await fetch(`/api/contratos/${contratoId}/fiscal`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fiscalId, portaria, dataInicio }) });
    const j = await r.json().catch(() => ({}));
    setOcupado(false);
    if (!r.ok) return setErro(j.erro ?? "Falha ao designar.");
    setPortaria(""); router.refresh();
  }

  return (
    <form onSubmit={enviar} className="space-y-3 border-t border-borda px-5 py-4">
      <p className="text-xs font-semibold text-texto-suave">Designar fiscal</p>
      <select aria-label="Fiscal" value={fiscalId} onChange={(e) => setFiscalId(e.target.value)} className={campo}>
        {fiscais.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
      </select>
      <input aria-label="Portaria" required value={portaria} onChange={(e) => setPortaria(e.target.value)} placeholder="Portaria nº 000/2026" className={campo} />
      <input aria-label="Início" type="date" required value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} className={campo} />
      {aviso(erro)}
      <button disabled={ocupado || !fiscalId} className="rounded-lg bg-primario px-4 py-2 text-sm font-semibold text-white hover:bg-primario-escuro disabled:opacity-60">{ocupado ? "Salvando…" : "Designar"}</button>
    </form>
  );
}
