// Isolamento por RLS só vale se a role do app não furar as policies. Em produção, recusa operar com role
// superuser, com BYPASSRLS ou dona de tabela (a dona ignora RLS sem FORCE). Falha fechado.
export interface InfoRole { usuario: string; superuser: boolean; bypassRls: boolean; tabelasDonas: number }

export function problemasDaRole(i: InfoRole): string[] {
  const p: string[] = [];
  if (i.superuser) p.push("é superuser");
  if (i.bypassRls) p.push("tem BYPASSRLS");
  if (i.tabelasDonas > 0) p.push(`é dona de ${i.tabelasDonas} tabela(s) do schema public`);
  return p;
}

export function deveChecarRole(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.NODE_ENV !== "production") return false;
  if (env.NEXT_PHASE === "phase-production-build") return false;
  return env.FISCALIZE_CONEXAO_DONA !== "1"; // manutenção explícita (seed) roda como dona
}

type Consulta = (texto: string) => Promise<Array<Record<string, unknown>>>;

export async function verificarRoleSegura(consultar: Consulta, env: NodeJS.ProcessEnv = process.env): Promise<void> {
  if (!deveChecarRole(env)) return;
  const [r] = await consultar("select current_user as usuario, rolbypassrls as bypass, rolsuper as superuser from pg_roles where rolname = current_user");
  const [t] = await consultar("select count(*)::int as n from pg_tables where schemaname = 'public' and tableowner = current_user");
  if (!r) throw new Error("[segurança] não foi possível identificar a role do banco; operação recusada.");
  const problemas = problemasDaRole({ usuario: String(r.usuario), superuser: Boolean(r.superuser), bypassRls: Boolean(r.bypass), tabelasDonas: Number(t?.n ?? 0) });
  if (problemas.length) {
    const msg = `[segurança] DATABASE_URL usa a role "${r.usuario}", que ${problemas.join(", ")}: o RLS não isola os órgãos. Use a role fiscalize_app (sem BYPASSRLS, não dona). Operação recusada em produção.`;
    console.error(msg);
    throw new Error(msg);
  }
}
