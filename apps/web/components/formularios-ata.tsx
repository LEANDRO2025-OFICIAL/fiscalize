"use client";

import { useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { lerNumero, lerPlanilhaCsv } from "@contratacao/domain/src/orcamento-obra";
import { CampoControle, campoControle, linkControle } from "@/components/campos-controle";

const botao = "rounded-lg bg-primario px-4 py-2 text-sm font-semibold text-white hover:bg-primario-escuro disabled:opacity-60";
const campos = "grid gap-3 sm:grid-cols-2";
const modelo = "código;descrição;unidade;quantidade;preço unitário\r\n1;Material fictício de demonstração;un;100;12,50\r\n";

function Formulario({ endpoint, rotulo, children, preparar = (dados) => Object.fromEntries(dados), destino, aoSalvar }: {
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

export function NovaAta({ hoje }: { hoje: string }) {
  return (
    <details id="nova-ata" className="rounded-card border border-borda bg-superficie p-5">
      <summary className="cursor-pointer font-semibold">Cadastrar ata</summary>
      <div className="mt-4">
        <Formulario endpoint="/api/atas" rotulo="Salvar ata" destino={(id) => `/atas/${id}`}>
          <div className={campos}>
            <CampoControle rotulo="Número"><input className={campoControle} name="numero" required maxLength={40} /></CampoControle>
            <CampoControle rotulo="Ano"><input className={campoControle} type="number" name="ano" min={1} max={9999} required defaultValue={hoje.slice(0, 4)} /></CampoControle>
            <CampoControle rotulo="Objeto" amplo><textarea className={campoControle} name="objeto" required maxLength={600} /></CampoControle>
            <CampoControle rotulo="Fornecedor"><input className={campoControle} name="fornecedorNome" required maxLength={200} /></CampoControle>
            <CampoControle rotulo="CNPJ do fornecedor"><input className={campoControle} name="fornecedorCnpj" required maxLength={18} /></CampoControle>
            <CampoControle rotulo="Data da assinatura"><input className={campoControle} name="dataAssinatura" type="date" required /></CampoControle>
            <CampoControle rotulo="Fim da vigência"><input className={campoControle} name="vigenciaFim" type="date" required /></CampoControle>
            <CampoControle rotulo="Prorrogada até (opcional)"><input className={campoControle} name="prorrogadaAte" type="date" /></CampoControle>
            <CampoControle rotulo="Situação"><select className={campoControle} name="situacao"><option value="ativa">Ativa</option><option value="cancelada">Cancelada</option></select></CampoControle>
          </div>
        </Formulario>
      </div>
    </details>
  );
}

function novoItem(dados: FormData) {
  return { ...Object.fromEntries(dados), valorUnitarioCentavos: Math.round(lerNumero(String(dados.get("valorUnitario"))) * 100) };
}

export function ItensAta({ id, proximo }: { id: string; proximo: number }) {
  const endpoint = `/api/atas/${id}/itens`;
  const [previa, setPrevia] = useState<ReturnType<typeof lerPlanilhaCsv>>();
  const [erroArquivo, setErroArquivo] = useState("");
  async function importar(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.currentTarget.files?.[0];
    e.currentTarget.value = "";
    if (!arquivo) return;
    setPrevia(undefined);
    if (arquivo.size > 512 * 1024) return setErroArquivo("Arquivo grande demais (máximo de 512 KB).");
    setErroArquivo("");
    try {
      setPrevia(lerPlanilhaCsv(await arquivo.text()));
    } catch {
      setErroArquivo("Não foi possível ler a planilha.");
    }
  }
  return (
    <details className="rounded-card border border-borda bg-superficie p-5">
      <summary className="cursor-pointer font-semibold">Adicionar ou importar itens</summary>
      <div className="mt-4 space-y-5">
        <Formulario endpoint={endpoint} rotulo="Salvar item" preparar={novoItem} key={proximo}>
          <div className={campos}>
            <CampoControle rotulo="Número do item"><input className={campoControle} name="numeroItem" type="number" min={1} max={2147483647} defaultValue={proximo} required /></CampoControle>
            <CampoControle rotulo="Unidade"><input className={campoControle} name="unidade" maxLength={10} required /></CampoControle>
            <CampoControle rotulo="Descrição" amplo><input className={campoControle} name="descricao" maxLength={200} required /></CampoControle>
            <CampoControle rotulo="Quantidade registrada"><input className={campoControle} inputMode="decimal" name="quantidadeRegistrada" required /></CampoControle>
            <CampoControle rotulo="Preço unitário (R$)"><input className={campoControle} inputMode="decimal" name="valorUnitario" required /></CampoControle>
          </div>
        </Formulario>
        <div className="border-t border-borda pt-4">
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <label className={linkControle}>Importar planilha (CSV)
              <input type="file" accept=".csv,text/csv,text/plain" onChange={importar} className="mt-1 block w-full text-texto-suave" />
            </label>
            <a className={linkControle} href={`data:text/csv;charset=utf-8,${encodeURIComponent("\uFEFF" + modelo)}`} download="modelo-itens-ata.csv">Baixar modelo</a>
          </div>
          <p className="mt-2 text-sm text-texto-suave">Os itens importados são acrescentados à ata. A numeração segue a ordem da planilha.</p>
          {erroArquivo && <p role="alert" className="mt-2 text-sm text-erro">{erroArquivo}</p>}
          {previa?.erros.length ? <ul className="mt-2 list-inside list-disc text-sm text-erro" role="alert">
            {previa.erros.slice(0, 10).map((e, i) => <li key={i}>{e.linha ? `Linha ${e.linha}: ` : ""}{e.mensagem}</li>)}
            {previa.erros.length > 10 && <li>Mais {previa.erros.length - 10} problemas na planilha.</li>}
          </ul> : null}
          {previa?.itens.length ? (
            <div className="mt-3 space-y-2">
              <p className="text-sm">{previa.itens.length} {previa.itens.length === 1 ? "item pronto" : "itens prontos"} para importar.</p>
              <ol className="max-h-44 list-inside list-decimal overflow-auto text-sm text-texto-suave">
                {previa.itens.map((i, n) => <li key={n}>{i.descricao} · {i.quantidade.toLocaleString("pt-BR")} {i.unidade} · {i.valorUnitario.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</li>)}
              </ol>
              <Formulario endpoint={endpoint} rotulo="Confirmar importação" aoSalvar={() => setPrevia(undefined)} preparar={() => ({
                itens: previa.itens.map((i, n) => ({
                  numeroItem: proximo + n, descricao: i.descricao, unidade: i.unidade,
                  quantidadeRegistrada: i.quantidade, valorUnitarioCentavos: Math.round(i.valorUnitario * 100),
                })),
              })} />
            </div>
          ) : null}
        </div>
      </div>
    </details>
  );
}

type Item = { id: string; numeroItem: number; descricao: string; quantidadeSaldo: string; unidade: string };

export function ConsumoAta({ id, itens, contratos, hoje, inicio, fim }: {
  id: string; itens: Item[]; contratos: { id: string; numero: string }[]; hoje: string; inicio: string; fim: string;
}) {
  return (
    <details className="rounded-card border border-borda bg-superficie p-5">
      <summary className="cursor-pointer font-semibold">Registrar consumo</summary>
      <div className="mt-4">
        <Formulario endpoint={`/api/atas/${id}/consumos`} rotulo="Salvar consumo">
          <div className={campos}>
            <CampoControle rotulo="Item" amplo><select className={campoControle} name="ataItemId" required>
              {itens.map((i) => <option key={i.id} value={i.id}>{i.numeroItem}. {i.descricao} (saldo {Number(i.quantidadeSaldo).toLocaleString("pt-BR", { maximumFractionDigits: 4 })} {i.unidade})</option>)}
            </select></CampoControle>
            <CampoControle rotulo="Quantidade"><input className={campoControle} inputMode="decimal" name="quantidade" required /></CampoControle>
            <CampoControle rotulo="Data do consumo"><input className={campoControle} name="data" type="date" min={inicio} max={fim} defaultValue={hoje < fim ? hoje : fim} required /></CampoControle>
            <CampoControle rotulo="Documento"><input className={campoControle} name="documento" maxLength={300} required /></CampoControle>
            <CampoControle rotulo="Contrato (opcional)"><select className={campoControle} name="contratoId">
              <option value="">Sem contrato vinculado</option>
              {contratos.map((c) => <option key={c.id} value={c.id}>{c.numero}</option>)}
            </select></CampoControle>
          </div>
        </Formulario>
      </div>
    </details>
  );
}

export function GerarContratoAta({ id, itens, hoje, inicio }: { id: string; itens: Item[]; hoje: string; inicio: string }) {
  return (
    <details className="rounded-card border border-borda bg-superficie p-5">
      <summary className="cursor-pointer font-semibold">Gerar contrato</summary>
      <div className="mt-4">
        <Formulario endpoint={`/api/atas/${id}/contrato`} rotulo="Gerar contrato" destino={(contrato) => `/contratos/${contrato}`}
          preparar={(dados) => ({
            numero: dados.get("numero"), categoria: dados.get("categoria"), dataAssinatura: dados.get("dataAssinatura"), dataFim: dados.get("dataFim"),
            itens: itens.flatMap((item) => {
              const quantidade = String(dados.get(item.id) ?? "").trim();
              return quantidade ? [{ ataItemId: item.id, quantidade }] : [];
            }),
          })}>
          <div className={campos}>
            <CampoControle rotulo="Número do contrato"><input className={campoControle} name="numero" maxLength={40} required /></CampoControle>
            <CampoControle rotulo="Categoria"><select className={campoControle} name="categoria"><option value="bens">Bens</option><option value="servico">Serviço</option><option value="engenharia">Engenharia</option></select></CampoControle>
            <CampoControle rotulo="Assinatura do contrato"><input className={campoControle} name="dataAssinatura" type="date" min={inicio} max={hoje} defaultValue={hoje} required /></CampoControle>
            <CampoControle rotulo="Fim da vigência do contrato"><input className={campoControle} name="dataFim" type="date" required /></CampoControle>
          </div>
          <p className="text-sm text-texto-suave">Preencha as quantidades dos itens a contratar. Ao gerar o contrato, as quantidades serão descontadas do saldo da ata.</p>
          <div className={campos}>
            {itens.map((i) => <CampoControle key={i.id} rotulo={`Quantidade do item ${i.numeroItem}`}
              dica={`${i.descricao} · saldo de ${Number(i.quantidadeSaldo).toLocaleString("pt-BR", { maximumFractionDigits: 4 })} ${i.unidade}`}>
              <input className={campoControle} name={i.id} inputMode="decimal" />
            </CampoControle>)}
          </div>
        </Formulario>
      </div>
    </details>
  );
}
