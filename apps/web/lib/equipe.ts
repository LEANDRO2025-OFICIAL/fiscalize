// Equipe de fiscalização do contrato (migração 0022): validação, leitura e agrupamento para a portaria.
import { and, asc, eq } from "drizzle-orm";
import type { Tx } from "@contratacao/db/client";
import { contratoEquipe, FUNCOES_EQUIPE, type FuncaoEquipe } from "@contratacao/db/schema";

export const PODE_GERIR_EQUIPE = ["administrador", "controlador"];

export const ROTULO_FUNCAO: Record<FuncaoEquipe, string> = {
  gestor: "Gestor",
  gestor_suplente: "Gestor suplente",
  fiscal_tecnico: "Fiscal técnico",
  fiscal_tecnico_suplente: "Fiscal técnico suplente",
  fiscal_administrativo: "Fiscal administrativo",
  fiscal_administrativo_suplente: "Fiscal administrativo suplente",
};

export type MembroValidado = { ok: true; funcao: FuncaoEquipe; nome: string; matricula: string | null; usuarioId: string | null } | { ok: false; erro: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validarMembro(corpo: Record<string, unknown> | null | undefined): MembroValidado {
  const funcao = String(corpo?.funcao ?? "");
  if (!(FUNCOES_EQUIPE as readonly string[]).includes(funcao)) return { ok: false, erro: "Função inválida." };
  const nome = String(corpo?.nome ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
  if (!nome) return { ok: false, erro: "Informe o nome." };
  const matricula = String(corpo?.matricula ?? "").trim().slice(0, 40) || null;
  const usuario = String(corpo?.usuarioId ?? "").trim();
  if (usuario && !UUID.test(usuario)) return { ok: false, erro: "Usuário inválido." };
  return { ok: true, funcao: funcao as FuncaoEquipe, nome, matricula, usuarioId: usuario || null };
}

export async function listarEquipe(db: Tx, organizacaoId: string, contratoId: string) {
  return db.select({ id: contratoEquipe.id, funcao: contratoEquipe.funcao, nome: contratoEquipe.nome, matricula: contratoEquipe.matricula })
    .from(contratoEquipe)
    .where(and(eq(contratoEquipe.organizacaoId, organizacaoId), eq(contratoEquipe.contratoId, contratoId)))
    .orderBy(asc(contratoEquipe.criadoEm));
}

type Membro = { funcao: FuncaoEquipe | string; nome: string; matricula: string | null };

/** Agrupa a equipe nos papéis da portaria. Sem cadastro, tudo fica nulo e a portaria mantém [PREENCHER]. */
export function equipeParaPortaria(membros: Membro[]) {
  const primeiro = (f: FuncaoEquipe) => membros.find((m) => m.funcao === f) ?? null;
  const suplentes = membros.filter((m) => m.funcao.endsWith("_suplente"));
  return {
    gestor: primeiro("gestor"),
    fiscalTecnico: primeiro("fiscal_tecnico"),
    fiscalAdministrativo: primeiro("fiscal_administrativo"),
    suplentes,
  };
}
