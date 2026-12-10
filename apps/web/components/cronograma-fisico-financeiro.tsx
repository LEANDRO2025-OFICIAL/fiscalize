"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { cronograma } from "@contratacao/domain";
import { formatarMoeda } from "@/lib/formatar";

type Linha = cronograma.Previsao & { chave: number };
const campo = "w-full rounded-lg border border-borda-forte bg-white px-2 py-1.5";
const botaoSecundario = "rounded-lg border border-borda-forte px-3 py-1.5 text-sm font-semibold text-primario";
const percentual = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const moedaEixo = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact" });
const rotulos = { em_dia: "Em dia", atrasado: "Atrasado", adiantado: "Adiantado" };

function mes(competencia: string) {
  return Number(competencia.slice(0, 4)) * 12 + Number(competencia.slice(5));
}

function CurvaS({ pontos, competenciaAtual }: { pontos: cronograma.PontoCurvaS[]; competenciaAtual: string }) {
  const primeiro = pontos[0]!;
  const ultimo = pontos.at(-1)!;
  const origem = mes(primeiro.competencia) - 1;
  const meses = mes(ultimo.competencia) - origem;
  const realizados = pontos.filter((p) => p.competencia <= competenciaAtual);
  const maior = Math.max(1, ultimo.valorPrevistoAcumulado, realizados.at(-1)?.valorRealizadoAcumulado ?? 0);
  const x = (competencia: string) => 95 + (mes(competencia) - origem) / meses * 475;
  const y = (valor: number) => 160 - valor / maior * 130;
  const serie = (lista: typeof pontos, campo: "valorPrevistoAcumulado" | "valorRealizadoAcumulado") =>
    ["95,160", ...lista.map((p) => `${x(p.competencia)},${y(p[campo])}`)].join(" ");

  return (
    <figure className="max-w-3xl">
      <figcaption className="text-sm font-semibold">Curva S de valores acumulados</figcaption>
      <svg viewBox="0 0 600 194" role="img" aria-label="Curva S do valor acumulado previsto e realizado por competência" className="w-full">
        {[0, maior / 2, maior].map((valor) => (
          <g key={valor} className="text-texto-suave">
            <line x1="95" x2="570" y1={y(valor)} y2={y(valor)} className="stroke-borda-forte" />
            <text x="90" y={y(valor) + 4} textAnchor="end" fill="currentColor" fontSize="11">{moedaEixo.format(valor)}</text>
          </g>
        ))}
        <polyline points={serie(pontos, "valorPrevistoAcumulado")} fill="none" stroke="currentColor" strokeWidth="3" className="text-primario" />
        {realizados.length > 0 && <polyline points={serie(realizados, "valorRealizadoAcumulado")} fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="6 4" className="text-emerald-700" />}
        {meses > 1 && <text x={x(primeiro.competencia)} y="184" textAnchor="middle" fill="currentColor" fontSize="11" className="text-texto-suave">{primeiro.competencia}</text>}
        <text x="570" y="184" textAnchor="end" fill="currentColor" fontSize="11" className="text-texto-suave">{ultimo.competencia}</text>
      </svg>
      <div className="flex flex-wrap gap-4 text-xs">
        <span className="flex items-center gap-2"><span className="w-5 border-t-2 border-primario" />Previsto</span>
        <span className="flex items-center gap-2"><span className="w-5 border-t-2 border-dashed border-emerald-700" />Realizado</span>
      </div>
    </figure>
  );
}

export function CronogramaFisicoFinanceiro({ contratoId, previsoes, curvaS, competenciaAtual, podeEditar }: {
  contratoId: string;
  previsoes: cronograma.Previsao[];
  curvaS: cronograma.PontoCurvaS[];
  competenciaAtual: string;
  podeEditar: boolean;
}) {
  const router = useRouter();
  const proximaChave = useRef(-1);
  const [edicao, setEdicao] = useState<Linha[] | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [atualizando, iniciarAtualizacao] = useTransition();
  const [mensagem, setMensagem] = useState<{ erro: boolean; texto: string } | null>(null);
  const linhas = edicao ?? previsoes.map((p, chave) => ({ ...p, chave }));

  function editar(chave: number, campo: keyof cronograma.Previsao, valor: string) {
    setEdicao(linhas.map((linha) => linha.chave === chave ? { ...linha, [campo]: valor } : linha));
  }

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setMensagem(null);
    setSalvando(true);
    try {
      const resposta = await fetch(`/api/contratos/${contratoId}/cronograma`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ previsoes: linhas.map(({ chave: _chave, ...p }) => p) }),
      });
      if (!resposta.ok) {
        const dados = await resposta.json().catch(() => null) as { erro?: string } | null;
        setMensagem({ erro: true, texto: dados?.erro ?? "Não foi possível salvar o cronograma." });
        return;
      }
      setMensagem({ erro: false, texto: "Cronograma salvo." });
      iniciarAtualizacao(() => {
        router.refresh();
        setEdicao(null);
      });
    } catch {
      setMensagem({ erro: true, texto: "Não foi possível conectar para salvar o cronograma." });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="space-y-5 px-5 py-4 text-sm">
      {podeEditar && (
        <form onSubmit={salvar}>
          <fieldset disabled={salvando || atualizando} className="space-y-3 disabled:opacity-60">
            {linhas.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[36rem] text-left">
                  <thead><tr>
                    <th scope="col" className="p-2">Competência (AAAA-MM)</th>
                    <th scope="col" className="p-2">Físico previsto no mês (%)</th>
                    <th scope="col" className="p-2">Valor previsto no mês (R$)</th>
                    <th scope="col" className="sr-only">Ações</th>
                  </tr></thead>
                  <tbody className="divide-y divide-borda">
                    {linhas.map((linha, i) => (
                      <tr key={linha.chave}>
                        <td className="p-2"><input className={campo} aria-label={`Competência da linha ${i + 1}`} placeholder="AAAA-MM" required maxLength={7} pattern="[0-9]{4}-(0[1-9]|1[0-2])" value={linha.competencia} onChange={(e) => editar(linha.chave, "competencia", e.target.value)} /></td>
                        <td className="p-2"><input className={campo} aria-label={`Percentual físico da linha ${i + 1}`} inputMode="decimal" required value={linha.percentualFisicoPrevisto} onChange={(e) => editar(linha.chave, "percentualFisicoPrevisto", e.target.value)} /></td>
                        <td className="p-2"><input className={campo} aria-label={`Valor previsto da linha ${i + 1}`} inputMode="decimal" required value={linha.valorPrevisto} onChange={(e) => editar(linha.chave, "valorPrevisto", e.target.value)} /></td>
                        <td className="p-2"><button type="button" className="text-erro hover:underline" aria-label={`Remover linha ${i + 1}`} onClick={() => setEdicao(linhas.filter((l) => l.chave !== linha.chave))}>Remover</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={botaoSecundario} onClick={() => setEdicao([...linhas, { chave: proximaChave.current--, competencia: "", percentualFisicoPrevisto: "", valorPrevisto: "" }])}>Adicionar competência</button>
              {edicao && <button type="submit" className="rounded-lg bg-primario px-3 py-1.5 text-sm font-semibold text-white">{salvando ? "Salvando…" : "Salvar cronograma"}</button>}
              {edicao && <button type="button" className={botaoSecundario} onClick={() => { setEdicao(null); setMensagem(null); }}>Cancelar</button>}
            </div>
          </fieldset>
          {mensagem && <p role={mensagem.erro ? "alert" : "status"} className={`mt-3 ${mensagem.erro ? "text-erro" : "text-sucesso"}`}>{mensagem.texto}</p>}
        </form>
      )}

      {curvaS.length === 0 ? <p className="text-texto-suave">Nenhum cronograma cadastrado para este contrato.</p> : (
        <>
          <CurvaS pontos={curvaS} competenciaAtual={competenciaAtual} />
          <p className="text-texto-suave">O avanço físico realizado é estimado pelo valor líquido das medições aprovadas dividido pelo valor global. A situação é apurada após o fechamento da competência, com tolerância de 5 pontos percentuais.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-right tabular">
              <thead><tr className="bg-slate-50">
                {["Competência", "Previsto no mês", "Realizado no mês", "Desvio financeiro acumulado", "Físico previsto acumulado", "Físico estimado acumulado", "Desvio físico acumulado", "Situação"].map((titulo) => (
                  <th key={titulo} scope="col" className="px-3 py-2 first:text-left">{titulo}</th>
                ))}
              </tr></thead>
              <tbody className="divide-y divide-borda">
                {curvaS.map((p) => {
                  const futura = p.competencia > competenciaAtual;
                  return (
                    <tr key={p.competencia}>
                      <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-medium">{p.competencia}</th>
                      <td className="px-3 py-2">{formatarMoeda(p.valorPrevisto)}</td>
                      <td className="px-3 py-2">{futura ? "·" : formatarMoeda(p.valorRealizado)}</td>
                      <td className="px-3 py-2">{futura ? "·" : formatarMoeda(p.desvioFinanceiroAcumulado)}</td>
                      <td className="px-3 py-2">{percentual.format(p.fisicoPrevistoAcumulado)}%</td>
                      <td className="px-3 py-2">{futura ? "·" : `${percentual.format(p.fisicoRealizadoAcumulado)}%`}</td>
                      <td className="px-3 py-2">{futura ? "·" : `${percentual.format(p.desvioFisicoAcumulado)} p.p.`}</td>
                      <td className="px-3 py-2">{futura ? "Futura" : p.competencia === competenciaAtual ? "Em aberto" : rotulos[p.status]}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
