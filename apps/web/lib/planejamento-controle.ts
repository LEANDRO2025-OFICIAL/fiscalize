import { NextResponse } from "next/server";
import { comOrganizacao, type Tx } from "@contratacao/db/client";
import { registrarEvento, type NovoEvento } from "@contratacao/db/auditoria";
import { exigirMesmaOrigem } from "@/lib/origem";
import { getSessao } from "@/lib/sessao";

export function podeGerirControle(papel: string) {
  return papel === "administrador" || papel === "controlador";
}

export const uuidValido = (valor: string) => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(valor);

class ErroControle extends Error {
  constructor(mensagem: string, readonly status: number) {
    super(mensagem);
  }
}

export function rejeitar(mensagem: string, status = 422): never {
  throw new ErroControle(mensagem, status);
}

export function campo(form: FormData, nome: string, max: number, obrigatorio = false) {
  const valor = form.get(nome) ?? "";
  if (typeof valor !== "string" || valor.includes("\0")) rejeitar(`Campo inválido (${nome}).`);
  const texto = valor.trim();
  if ((obrigatorio && !texto) || texto.length > max) rejeitar(`Campo inválido (${nome}).`);
  return texto;
}

export function identificador(form: FormData, nome: string, obrigatorio = true) {
  const valor = campo(form, nome, 36, obrigatorio);
  if (valor && !uuidValido(valor)) rejeitar(`Identificador inválido (${nome}).`);
  return valor;
}

export function dataCivil(form: FormData, nome: string, obrigatorio = false) {
  const valor = campo(form, nome, 10, obrigatorio);
  if (!valor) return null;
  const data = new Date(`${valor}T00:00:00Z`);
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(valor) || valor.startsWith("0000") ||
      !Number.isFinite(data.getTime()) || data.toISOString().slice(0, 10) !== valor) {
    rejeitar("Informe uma data válida.");
  }
  return valor;
}

type Auditar = (tipo: NovoEvento["tipo"], entidade: string, id: string, payload: NovoEvento["payload"]) => Promise<unknown>;

export async function gravarControle<T = undefined>(
  request: Request,
  gravar: (form: FormData, tx: Tx, orgaoId: string, atorId: string, auditar: Auditar, dados: T | undefined) => Promise<{ id: string }>,
  preparar?: (form: FormData, orgaoId: string) => Promise<T>,
) {
  const origemNegada = exigirMesmaOrigem(request);
  if (origemNegada) return origemNegada;
  const sessao = await getSessao();
  if (!podeGerirControle(sessao.papel)) {
    return NextResponse.json({ erro: "Sem permissão para realizar esta operação." }, { status: 403 });
  }

  const form = await request.formData().catch(() => null);
  if (!form) return NextResponse.json({ erro: "Formulário inválido." }, { status: 400 });
  const { organizacaoId: orgaoId, usuarioId: atorId } = sessao;
  try {
    const dados = await preparar?.(form, orgaoId);
    const resultado = await comOrganizacao(orgaoId, (tx) =>
      gravar(form, tx, orgaoId, atorId, (tipo, entidade, entidadeId, payload) =>
        registrarEvento({ organizacaoId: orgaoId, tipo, entidade, entidadeId, atorId, payload }, tx), dados,
      ),
    );
    return NextResponse.json(resultado);
  } catch (erro) {
    if (erro instanceof ErroControle) {
      return NextResponse.json({ erro: erro.message }, { status: erro.status });
    }
    throw erro;
  }
}
