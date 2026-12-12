"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const itens = [
  { href: "/inicio", rotulo: "Início", icone: "M3 12l9-9 9 9M5 10v10h14V10" },
  { href: "/minhas-tarefas", rotulo: "Minhas tarefas", icone: "M9 11l3 3 8-8M20 12v7a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2h9" },
  { href: "/atas", rotulo: "Atas de registro de preços", icone: "M5 4h14v16H5zM8 8h8M8 12h8M8 16h5" },
  { href: "/pagamentos", rotulo: "Pagamentos", icone: "M3 6h18v12H3zM3 10h18M6 15h4" },
  { href: "/contratos", rotulo: "Contratos", icone: "M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6" },
  { href: "/vencimentos", rotulo: "Vencimentos", icone: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" },
  { href: "/agenda", rotulo: "Agenda de prazos", icone: "M8 7V3m8 4V3M4 11h16M5 5h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z" },
  { href: "/medicoes", rotulo: "Medições", icone: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { href: "/checklists", rotulo: "Checklists", icone: "M9 11l3 3 8-8M20 12v7a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2h9" },
  { href: "/ocorrencias", rotulo: "Ocorrências", icone: "M12 3l10 18H2zM12 10v4M12 17.5v.5" },
  { href: "/evidencias/nova", rotulo: "Evidências", icone: "M4 7h4l2-3h4l2 3h4v13H4zM12 17a4 4 0 100-8 4 4 0 000 8z" },
  { href: "/planejamento", rotulo: "Planejamento", icone: "M4 5h16v15H4zM4 9h16M8 3v4M16 3v4M8 13h3M8 16h6" },
  { href: "/fase-preparatoria", rotulo: "Fase preparatória", icone: "M6 3h9l4 4v14H6zM15 3v4h4M9 12l1.5 1.5L13 11M9 17l1.5 1.5L13 16M15 12.5h1M15 17.5h1" },
  { href: "/determinacoes", rotulo: "Determinações", icone: "M5 4h14v16H5zM8 8h8M8 12h8M8 16h4" },
  { href: "/auditoria", rotulo: "Trilha de auditoria", icone: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4" },
  { href: "/sinais-risco", rotulo: "Sinais de risco", icone: "M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" },
  { href: "/licitacoes", rotulo: "Licitações", icone: "M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" },
  { href: "/sentinela", rotulo: "Sentinela", icone: "M9 12l2 2 4-4M6 2L15 5l-3 6m0 0l6 6M18 18V18M18 18l-4-4M18 18l-3-3M18 18h-6M18 18v-6" },
  { href: "/obrigacoes", rotulo: "Obrigações", icone: "M5 13l4 4L19 7" },
  { href: "/recebimentos", rotulo: "Recebimentos", icone: "M5 19L19 5M7 7h10v10H7z" },
  { href: "/mapa-obras", rotulo: "Mapa de obras", icone: "M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-1.343 3-3m-3 3c0 1.657-1.343 3-3 3" },
  { href: "/pncp", rotulo: "PNCP", icone: "M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" },
  { href: "/fornecedores", rotulo: "Concentração por fornecedor", icone: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { href: "/configuracoes", rotulo: "Portal de transparência", icone: "M4 5h16v14H4zM4 9h16M8 13h8M8 16h4" },
  { href: "/configuracoes/feriados", rotulo: "Feriados do órgão", icone: "M8 7V3m8 4V3M4 11h16M5 5h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1zM9 16l2 2 4-4" },
  { href: "/vinculos-fornecedores", rotulo: "Vínculos de fornecedor", icone: "M13 10V13M4 4l11.115 11.115M4 16l11.115-11.115M14 9V4l5 5m0 0v5m-5 5H4" },
];

const GRUPOS: { titulo: string | null; hrefs: string[] }[] = [
  { titulo: null, hrefs: ["/inicio", "/minhas-tarefas"] },
  { titulo: "Planejamento", hrefs: ["/planejamento", "/fase-preparatoria", "/licitacoes", "/sinais-risco"] },
  {
    titulo: "Contratos (Fiscalize)",
    hrefs: ["/contratos", "/atas", "/medicoes", "/pagamentos", "/obrigacoes", "/recebimentos", "/vencimentos", "/agenda", "/mapa-obras", "/ocorrencias", "/evidencias/nova", "/vinculos-fornecedores", "/fornecedores"],
  },
  { titulo: "Determinações", hrefs: ["/determinacoes", "/checklists", "/auditoria", "/sentinela"] },
  { titulo: "PNCP", hrefs: ["/pncp"] },
  { titulo: "Configurações", hrefs: ["/configuracoes", "/configuracoes/feriados"] },
];

export function Navegacao({ tarefasCriticas = 0, podeGerirPagamentos = false }: { tarefasCriticas?: number; podeGerirPagamentos?: boolean }) {
  const caminho = usePathname();
  const porHref = new Map(itens.map((i) => [i.href, i]));
  return (
    <nav aria-label="Principal" className="flex flex-col gap-5 px-3">
      {GRUPOS.map((g, n) => (
        <div key={g.titulo ?? `grupo-${n}`}>
          {g.titulo && <p className="px-3 pb-1.5 text-xs font-medium text-slate-400">{g.titulo}</p>}
          <ul className="flex flex-col gap-0.5">
            {g.hrefs.map((href) => {
              const i = porHref.get(href);
              if (!i || (href === "/pagamentos" && !podeGerirPagamentos)) return null;
              const ativo = caminho === i.href || (i.href !== "/configuracoes" && caminho.startsWith(i.href + "/"));
              return (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    aria-current={ativo ? "page" : undefined}
                    className={`relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      ativo
                        ? "bg-white/10 text-white before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-[#3fbf87]"
                        : "text-slate-300 hover:bg-white/6 hover:text-white"
                    }`}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={i.icone} /></svg>
                    {i.rotulo}
                    {i.href === "/minhas-tarefas" && tarefasCriticas > 0 && (
                      <span className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-xs font-semibold text-white" aria-label={`${tarefasCriticas} tarefas críticas`}>{tarefasCriticas > 99 ? "99+" : tarefasCriticas}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
