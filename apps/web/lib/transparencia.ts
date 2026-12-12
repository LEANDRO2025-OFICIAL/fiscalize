import { db, garantirRoleSegura } from "@contratacao/db/client";
import { transparencia } from "@contratacao/domain";
import { sql } from "drizzle-orm";
import { NOME_PORTAL_DEMO, registrosDemo } from "@/lib/transparencia-demo";

export const CACHE_PORTAL = "private, max-age=30, must-revalidate";

export async function nomePortal(slug: string): Promise<string | null> {
  if (!transparencia.slugValido(slug)) return null;
  if (slug === transparencia.SLUG_DEMONSTRACAO) return NOME_PORTAL_DEMO;
  await garantirRoleSegura();
  const [orgao] = await db.execute<{ nome: string }>(sql`SELECT nome FROM public.transparencia_orgao(${slug})`);
  return orgao?.nome ?? null;
}

const consultas = {
  contratos: { funcao: sql`public.transparencia_contratos`, busca: sql`concat_ws(' ', f.numero, f.objeto, f.fornecedor, f.cnpj)` },
  atas: { funcao: sql`public.transparencia_atas`, busca: sql`concat_ws(' ', f.numero || '/' || f.ano, f.objeto, f.fornecedor)` },
  pagamentos: { funcao: sql`public.transparencia_pagamentos`, busca: sql`f.contrato` },
};

export async function listarPortal<S extends transparencia.Secao>(
  slug: string, secao: S, q: string, deslocamento: number, limite: number,
): Promise<{ nome: string; registros: transparencia.RegistrosPublicos[S][] } | null> {
  if (!transparencia.slugValido(slug)) return null;
  if (slug === transparencia.SLUG_DEMONSTRACAO) {
    const termo = q.toLowerCase();
    const registros = registrosDemo[secao].filter((r) => {
      const texto = "contrato" in r ? r.contrato : [
        "ano" in r ? `${r.numero}/${r.ano}` : r.numero, r.objeto, r.fornecedor, "cnpj" in r ? r.cnpj : null,
      ].filter(Boolean).join(" ");
      return texto.toLowerCase().includes(termo);
    });
    return { nome: NOME_PORTAL_DEMO, registros: registros.slice(deslocamento, deslocamento + limite) };
  }

  await garantirRoleSegura();
  const { funcao, busca } = consultas[secao];
  type Linha = transparencia.RegistrosPublicos[S] & { nome_portal: string; ordinality: string | null };
  // A existência do portal e os registros são lidos no mesmo snapshot. Um portal vazio ainda devolve seu nome.
  const linhas = await db.execute(sql`
    SELECT o.nome AS nome_portal, l.*
    FROM public.transparencia_orgao(${slug}) o
    LEFT JOIN LATERAL (
      SELECT f.* FROM ${funcao}(${slug}) WITH ORDINALITY f
      WHERE ${q} = '' OR strpos(lower(${busca}), lower(${q})) > 0
      ORDER BY f.ordinality LIMIT ${limite} OFFSET ${deslocamento}
    ) l ON true
    ORDER BY l.ordinality
  `) as unknown as Linha[];
  if (!linhas[0]) return null;
  return { nome: linhas[0].nome_portal, registros: linhas.filter((l) => l.ordinality !== null) };
}
