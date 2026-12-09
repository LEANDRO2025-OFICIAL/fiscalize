"use client";

import { useMemo, useState } from "react";
import { buscarRegra, diagnosticar, relatorioPorEnte, type ItemDiagnostico, type RegraErro } from "@contratacao/esfinge";
import { Cartao, Selo } from "@/components/ui";

const LIMITE_ARQUIVO = 5 * 1024 * 1024;

const rotuloSeveridade: Record<RegraErro["severidade"], string> = {
  impeditiva: "Impeditiva",
  nao_impeditiva: "Alerta",
  nao_informada: "Severidade não informada",
};
const tomSeveridade = { impeditiva: "erro", nao_impeditiva: "alerta", nao_informada: "neutro" } as const;

const EXEMPLO = [
  "UG: Município Fictício de Exemplo - competência 03/2026",
  "CON164 - Caso exista Contrato informado no Empenho, mas não encontre correspondência",
  "CON229 - Consistência da Conta Corrente 14",
].join("\n");

function Item({ item }: { item: ItemDiagnostico }) {
  const r = item.regra;
  return (
    <article className="border-b border-borda px-5 py-4 last:border-0">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-mono text-sm font-semibold text-texto">{item.codigo}</h3>
        {r ? <Selo tom={tomSeveridade[r.severidade]}>{rotuloSeveridade[r.severidade]}</Selo> : <Selo>Não está na base</Selo>}
        {r && <span className="text-xs text-texto-suave">{r.modulo} · {r.fase || "fase não indicada"}</span>}
        <span className="text-xs text-texto-suave">{item.ocorrencias.length} ocorrência{item.ocorrencias.length > 1 ? "s" : ""}</span>
      </div>
      {r ? (
        <div className="mt-3 grid gap-4 text-sm md:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">O que significa</p>
            <p className="mt-1 text-texto">{r.significado}</p>
            <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-texto-suave">Como corrigir</p>
            <ol className="mt-1 list-decimal space-y-1 pl-5 text-texto">{r.comoCorrigir.map((p) => <li key={p}>{p}</li>)}</ol>
            <p className="mt-3 text-texto-suave">{item.efeito}</p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-texto-suave">
            <p className="font-semibold text-texto">Texto oficial da regra</p>
            <p className="mt-1">{r.descricaoOficial}</p>
            {r.condicaoOficial && <p className="mt-1">{r.condicaoOficial}</p>}
            <p className="mt-2 font-semibold text-texto">Onde está e o que exige</p>
            <p className="mt-1">{item.fonte?.titulo}, {r.localNaFonte}.</p>
            <ul className="mt-1 space-y-0.5">{item.dispositivos.map((d) => <li key={d.id}>{d.local}: {d.resumo}</li>)}</ul>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-sm text-texto-suave">{item.efeito}</p>
      )}
      <details className="mt-2 text-xs text-texto-suave">
        <summary className="cursor-pointer">Onde aparece no que você colou</summary>
        <ul className="mt-1 space-y-0.5 font-mono">{item.ocorrencias.slice(0, 20).map((o) => <li key={`${o.linha}-${o.trecho}`}>linha {o.linha}: {o.trecho}</li>)}</ul>
      </details>
    </article>
  );
}

export function CorretorEsfinge() {
  const [texto, setTexto] = useState("");
  const [erroArquivo, setErroArquivo] = useState("");
  const [consulta, setConsulta] = useState("");
  const diag = useMemo(() => (texto.trim() ? diagnosticar(texto) : null), [texto]);
  const entes = useMemo(() => (texto.trim() ? relatorioPorEnte(texto) : []), [texto]);
  const regraConsultada = consulta.trim() ? buscarRegra(/^\d+$/.test(consulta.trim()) ? `CON${consulta.trim().padStart(3, "0")}` : consulta) : undefined;

  async function lerArquivo(arquivo: File | undefined) {
    setErroArquivo("");
    if (!arquivo) return;
    if (arquivo.size > LIMITE_ARQUIVO) { setErroArquivo("Arquivo acima de 5 MB. Envie só o retorno do pacote."); return; }
    setTexto(await arquivo.text());
  }

  return (
    <>
      <Cartao titulo="Retorno do e-Sfinge">
        <div className="space-y-3 p-5">
          <label htmlFor="retorno" className="block text-sm font-medium text-texto">Cole aqui a mensagem de erro ou o conteúdo do arquivo de retorno</label>
          <textarea
            id="retorno"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={7}
            maxLength={2_000_000}
            placeholder="Ex.: CON164 - Verifica a existência de Contrato"
            className="w-full rounded-lg border border-borda bg-white p-3 font-mono text-sm"
          />
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <label className="cursor-pointer rounded-lg border border-borda px-3 py-1.5 font-medium hover:bg-slate-50">
              Enviar arquivo (.txt, .json, .csv, .log)
              <input type="file" accept=".txt,.json,.csv,.log,.xml,text/*,application/json" className="sr-only" onChange={(e) => void lerArquivo(e.target.files?.[0])} />
            </label>
            <button type="button" onClick={() => setTexto(EXEMPLO)} className="rounded-lg px-3 py-1.5 text-primario hover:underline">Ver um exemplo</button>
            {texto && <button type="button" onClick={() => setTexto("")} className="rounded-lg px-3 py-1.5 text-texto-suave hover:underline">Limpar</button>}
            {erroArquivo && <span role="alert" className="text-erro">{erroArquivo}</span>}
          </div>
        </div>
      </Cartao>

      {diag && (
        <Cartao titulo={`Diagnóstico: ${diag.itens.length} regra${diag.itens.length === 1 ? "" : "s"} em ${diag.totalOcorrencias} ocorrência${diag.totalOcorrencias === 1 ? "" : "s"}`}>
          {diag.itens.length ? (
            <>
              <p className="border-b border-borda px-5 py-3 text-sm text-texto-suave">
                {diag.impeditivas} impeditiva{diag.impeditivas === 1 ? "" : "s"} (o pacote volta e precisa ser reenviado) e {diag.naoImpeditivas} alerta{diag.naoImpeditivas === 1 ? "" : "s"}. Comece pelas impeditivas.
              </p>
              {diag.itens.map((i) => <Item key={i.codigo} item={i} />)}
            </>
          ) : (
            <p className="px-5 py-4 text-sm text-texto-suave">Nenhum código de regra (CON ou RNE) encontrado no texto. Cole a mensagem completa do retorno, com o código.</p>
          )}
          <p className="border-t border-borda px-5 py-3 text-xs text-texto-suave">{diag.aviso}</p>
        </Cartao>
      )}

      {entes.length > 1 && (
        <Cartao titulo="Por unidade gestora">
          <ul className="divide-y divide-borda text-sm">
            {entes.map((e) => (
              <li key={e.ente} className="flex flex-wrap justify-between gap-2 px-5 py-2.5">
                <span className="font-medium text-texto">{e.ente}</span>
                <span className="text-texto-suave">{e.ocorrencias} ocorrências, {e.impeditivas} impeditivas · {e.codigos.join(", ")}</span>
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      <Cartao titulo="Consultar uma regra pelo código">
        <div className="space-y-3 p-5 text-sm">
          <input value={consulta} onChange={(e) => setConsulta(e.target.value)} placeholder="Ex.: CON708" aria-label="Código da regra" className="w-48 rounded-lg border border-borda p-2 font-mono" />
          {consulta.trim() && !regraConsultada && <p className="text-texto-suave">Código não encontrado no manual 2026 v2.0.</p>}
          {regraConsultada && (
            <div>
              <p className="font-semibold text-texto">{regraConsultada.codigo} · {rotuloSeveridade[regraConsultada.severidade]} · {regraConsultada.modulo}</p>
              <p className="mt-1 text-texto">{regraConsultada.significado}</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5">{regraConsultada.comoCorrigir.map((p) => <li key={p}>{p}</li>)}</ol>
              <p className="mt-2 text-xs text-texto-suave">Fonte: Manual e-Sfinge 2026 v2.0, {regraConsultada.localNaFonte}.</p>
            </div>
          )}
        </div>
      </Cartao>
    </>
  );
}
