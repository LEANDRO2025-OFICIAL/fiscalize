"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";

export function FormularioControle({
  rota, acao, campos, botao, abrirRegistro, children,
}: {
  rota: "/planejamento" | "/determinacoes" | "/fase-preparatoria";
  acao: string;
  campos?: Record<string, string>;
  botao: string;
  abrirRegistro?: boolean;
  children?: ReactNode;
}) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState<{ texto: string; erro?: boolean } | null>(null);

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ocupado) return;
    const form = evento.currentTarget;
    const dados = new FormData(form);
    setOcupado(true);
    setMensagem(null);
    try {
      const resposta = await fetch(`/api${rota}`, { method: "POST", body: dados });
      const resultado: { erro?: string; id?: string } | null = await resposta.json().catch(() => null);
      if (!resposta.ok || !resultado?.id) {
        setMensagem({ texto: resultado?.erro ?? "Não foi possível salvar. Tente novamente.", erro: true });
        return;
      }
      form.reset();
      setMensagem({ texto: "Registro salvo." });
      if (abrirRegistro) router.push(`${rota}/${resultado.id}`);
      else router.refresh();
    } catch {
      setMensagem({ texto: "Não foi possível confirmar o registro. Atualize a página antes de tentar novamente.", erro: true });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <form onSubmit={salvar} className="px-5 py-4">
      <input type="hidden" name="acao" value={acao} />
      {Object.entries(campos ?? {}).map(([nome, valor]) => <input key={nome} type="hidden" name={nome} value={valor} />)}
      <fieldset disabled={ocupado} className="grid gap-4 sm:grid-cols-2">
        {children}
        <div className="sm:col-span-2">
          <button className="rounded-lg bg-primario px-4 py-2 text-sm font-semibold text-white hover:bg-primario-escuro disabled:opacity-60">
            {ocupado ? "Salvando…" : botao}
          </button>
        </div>
      </fieldset>
      {mensagem && <p role={mensagem.erro ? "alert" : "status"} className={`mt-2 text-sm ${mensagem.erro ? "text-erro" : "text-sucesso"}`}>{mensagem.texto}</p>}
    </form>
  );
}
