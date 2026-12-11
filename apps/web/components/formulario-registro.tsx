"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";

const botao = "rounded-lg bg-primario px-4 py-2 text-sm font-semibold text-white hover:bg-primario-escuro disabled:opacity-60";

export function FormularioRegistro({ endpoint, rotulo, children, preparar = (dados) => Object.fromEntries(dados), destino, aoSalvar }: {
  endpoint: string;
  rotulo: string;
  children?: ReactNode;
  preparar?: (dados: FormData) => unknown;
  destino?: (id: string) => string;
  aoSalvar?: () => void;
}) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean }>();
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupado) return;
    const form = e.currentTarget;
    setMensagem(undefined);
    setOcupado(true);
    try {
      const r = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(preparar(new FormData(form))),
      });
      const dados = await r.json().catch(() => null);
      if (!r.ok) {
        setMensagem({ erro: true, texto: dados?.erro ?? "O registro não pôde ser salvo." });
        return;
      }
      if (destino && typeof dados?.id === "string") {
        router.push(destino(dados.id));
      } else {
        form.reset();
        aoSalvar?.();
        setMensagem({ erro: false, texto: "Registro salvo." });
      }
      router.refresh();
    } catch {
      setMensagem({ erro: true, texto: "Falha de comunicação. Confira se o registro foi salvo antes de tentar novamente." });
    } finally {
      setOcupado(false);
    }
  }
  return (
    <form className="space-y-4" onSubmit={enviar}>
      <fieldset disabled={ocupado} className="space-y-4">
        {children}
        <button className={botao} type="submit">{ocupado ? "Salvando…" : rotulo}</button>
      </fieldset>
      {mensagem && <p role={mensagem.erro ? "alert" : "status"} className={mensagem.erro ? "text-sm text-erro" : "text-sm text-sucesso"}>{mensagem.texto}</p>}
    </form>
  );
}
