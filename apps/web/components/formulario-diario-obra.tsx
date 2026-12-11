"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { diario } from "@contratacao/domain";

type Registro = diario.RegistroDiario & { id: string };
type Estado = { mensagem: string; erro: boolean };

const campo = "rounded-lg border border-borda px-3 py-2";
const rotulo = "grid gap-1 text-sm font-medium";
const botao = "rounded-lg bg-marinho px-4 py-2 text-sm font-semibold text-white hover:bg-marinho-2 disabled:opacity-50";

export function FormularioDiarioObra({ contratoId, dataInicial, registro }: {
  contratoId: string; dataInicial: string; registro?: Registro;
}) {
  const router = useRouter();
  const { estado, enviando, enviar } = useSalvarDiario(async (form) => {
    const data = String(form.get("data"));
    const corpo = {
      diarioId: registro?.id,
      data,
      clima: form.get("clima"),
      efetivoProprio: Number(form.get("efetivoProprio")),
      efetivoTerceiros: Number(form.get("efetivoTerceiros")),
      servicosExecutados: form.get("servicosExecutados"),
      ocorrencias: form.get("ocorrencias"),
      equipamentos: form.get("equipamentos"),
    };
    const erro = await salvar(`/api/contratos/${contratoId}/diario`, corpo);
    if (erro) return { mensagem: erro, erro: true };

    if (data.slice(0, 7) !== dataInicial.slice(0, 7)) {
      router.push(`/contratos/${contratoId}/diario?competencia=${data.slice(0, 7)}`);
    }
    router.refresh();
    return { mensagem: registro ? "Registro atualizado." : "Registro criado.", erro: false };
  }, !registro);

  return (
    <form method="post" onSubmit={enviar} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className={rotulo}>Data
          <input className={campo} type="date" name="data" required readOnly={!!registro}
            min="0001-01-01" max="9999-12-31" defaultValue={registro?.data ?? dataInicial} />
        </label>
        <label className={rotulo}>Clima
          <select className={campo} name="clima" defaultValue={registro?.clima ?? "bom"}>
            {Object.entries(diario.CLIMAS).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
          </select>
        </label>
        <label className={rotulo}>Efetivo próprio
          <input className={campo} type="number" name="efetivoProprio" required min={0} max={diario.LIMITE_EFETIVO}
            defaultValue={registro?.efetivoProprio ?? 0} />
        </label>
        <label className={rotulo}>Efetivo de terceiros
          <input className={campo} type="number" name="efetivoTerceiros" required min={0} max={diario.LIMITE_EFETIVO}
            defaultValue={registro?.efetivoTerceiros ?? 0} />
        </label>
      </div>
      <label className={rotulo}>Serviços executados
        <textarea className={campo} name="servicosExecutados" required maxLength={diario.LIMITE_TEXTO} defaultValue={registro?.servicosExecutados} />
      </label>
      <label className={rotulo}>Ocorrências
        <textarea className={campo} name="ocorrencias" maxLength={diario.LIMITE_TEXTO} defaultValue={registro?.ocorrencias ?? ""} />
      </label>
      <label className={rotulo}>Equipamentos
        <textarea className={campo} name="equipamentos" maxLength={diario.LIMITE_TEXTO} defaultValue={registro?.equipamentos ?? ""} />
      </label>
      <button type="submit" className={botao} disabled={enviando}>{enviando ? "Salvando…" : registro ? "Salvar edição" : "Registrar dia"}</button>
      <Retorno estado={estado} />
    </form>
  );
}

export function FormularioComplementoDiario({ contratoId, diarioId }: { contratoId: string; diarioId: string }) {
  const router = useRouter();
  const { estado, enviando, enviar } = useSalvarDiario(async (form) => {
    const erro = await salvar(`/api/contratos/${contratoId}/diario/${diarioId}/complemento`, { texto: form.get("texto") });
    if (erro) return { mensagem: erro, erro: true };
    router.refresh();
    return { mensagem: "Complemento adicionado.", erro: false };
  }, true);

  return (
    <form method="post" onSubmit={enviar} className="space-y-3">
      <label className={rotulo}>Complemento
        <textarea className={campo} name="texto" required maxLength={diario.LIMITE_TEXTO} />
      </label>
      <button type="submit" className={botao} disabled={enviando}>{enviando ? "Salvando…" : "Adicionar complemento"}</button>
      <Retorno estado={estado} />
    </form>
  );
}

export function FormularioFotoDiario({ contratoId, diarioId, complementoId }: {
  contratoId: string; diarioId: string; complementoId?: string;
}) {
  const router = useRouter();
  const { estado, enviando, enviar } = useSalvarDiario(async (form) => {
    const erro = await salvar(`/api/contratos/${contratoId}/diario/${diarioId}/fotos`, form);
    if (erro) return { mensagem: erro, erro: true };
    router.refresh();
    return { mensagem: "Foto anexada.", erro: false };
  }, true);

  return (
    <form method="post" encType="multipart/form-data" onSubmit={enviar} className="space-y-2">
      {complementoId && <input type="hidden" name="complementoId" value={complementoId} />}
      <label className={rotulo}>Foto em JPEG, PNG ou WebP (até 15 MB)
        <input className={campo} type="file" name="arquivo" accept="image/jpeg,image/png,image/webp" required />
      </label>
      <button type="submit" className={botao} disabled={enviando}>{enviando ? "Enviando…" : "Anexar foto"}</button>
      <Retorno estado={estado} />
    </form>
  );
}

function useSalvarDiario(operacao: (form: FormData) => Promise<Estado>, limparAposSucesso: boolean) {
  const [estado, atualizarEstado] = useState<Estado | null>(null);
  const [enviando, atualizarEnvio] = useState(false);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    const formulario = evento.currentTarget;
    atualizarEnvio(true);
    atualizarEstado(null);
    try {
      const resultado = await operacao(new FormData(formulario));
      if (!resultado.erro && limparAposSucesso) formulario.reset();
      atualizarEstado(resultado);
    } finally {
      atualizarEnvio(false);
    }
  }

  return { estado, enviando, enviar };
}

async function salvar(url: string, corpo: object): Promise<string | null> {
  try {
    const multipart = corpo instanceof FormData;
    const resposta = await fetch(url, {
      method: "POST",
      ...(!multipart ? { headers: { "Content-Type": "application/json" } } : {}),
      body: multipart ? corpo : JSON.stringify(corpo),
    });
    if (resposta.ok && !resposta.redirected) return null;
    if (resposta.redirected) return "Sua sessão expirou. Entre novamente para salvar.";
    const dados = await resposta.json();
    if (typeof dados?.erro === "string") return dados.erro;
  } catch {
    // Falhas de rede e respostas sem JSON recebem a mesma mensagem.
  }
  return "Não foi possível salvar. Tente novamente.";
}

function Retorno({ estado }: { estado: Estado | null }) {
  if (!estado) return null;
  return <p role={estado.erro ? "alert" : "status"} className="text-sm">{estado.mensagem}</p>;
}
