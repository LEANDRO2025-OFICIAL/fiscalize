import { describe, it, expect } from "vitest";
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { AVISO_DEMONSTRACAO, montarDemonstracao } from "./demonstracao";

const demo = montarDemonstracao();
const tudo = JSON.stringify(demo);

describe("demonstração pública", () => {
  it("roda os motores sem erro e produz as 5 etapas do ciclo, na ordem", () => {
    expect(demo.etapas.map((e) => e.id)).toEqual(["planejamento", "fase-preparatoria", "contratacao", "fiscalizacao", "transparencia-e-controle"]);
    expect(demo.etapas.map((e) => e.ordem)).toEqual([1, 2, 3, 4, 5]);
    for (const e of demo.etapas) {
      expect(e.servidor.length, e.id).toBeGreaterThan(0);
      expect(e.destaques.length, e.id).toBeGreaterThan(0);
      expect(e.tabelas.length, e.id).toBeGreaterThan(0);
      expect(e.motores.length, e.id).toBeGreaterThan(0);
      expect(e.fundamento.length, e.id).toBeGreaterThan(0);
      for (const t of e.tabelas) {
        expect(t.linhas.length, t.titulo).toBeGreaterThan(0);
        for (const l of t.linhas) expect(l.length, t.titulo).toBe(t.colunas.length);
      }
    }
  });

  it("é determinística: duas montagens dão o mesmo resultado", () => {
    expect(JSON.stringify(montarDemonstracao())).toBe(tudo);
  });

  it("traz as saídas dos motores para o caso", () => {
    const valores = (id: string) => demo.etapas.find((e) => e.id === id)!.destaques.map((d) => d.valor.replace(/ /g, " "));
    expect(valores("fase-preparatoria")).toContain("R$ 3.800,00"); // mediana após excluir a cotação vencida e o outlier
    expect(valores("contratacao")).toContain("R$ 264.600,00");
    expect(valores("fiscalizacao")).toEqual(expect.arrayContaining(["R$ 133.820,00", "R$ 1.520,00", "R$ 132.300,00"])); // bruto, glosa, líquido
    const conferencias = demo.etapas.flatMap((e) => e.tabelas).filter((t) => t.titulo === "Conferências automáticas").flatMap((t) => t.linhas.map((l) => l[1]!.texto));
    expect(conferencias.filter((t) => t.startsWith("Recusad"))).toHaveLength(4);
  });

  it("encadeia a trilha por hash e detecta adulteração", () => {
    const { eventos, integra, adulteracao } = demo.trilha;
    expect(eventos.length).toBeGreaterThanOrEqual(5);
    expect(integra).toBe(true);
    expect(eventos[0]!.hashAnterior).toBeNull();
    eventos.forEach((e, i) => {
      expect(e.sequencia).toBe(i + 1);
      expect(e.hash).toMatch(/^[0-9a-f]{64}$/);
      if (i > 0) expect(e.hashAnterior).toBe(eventos[i - 1]!.hash);
    });
    expect(new Set(eventos.map((e) => e.hash)).size).toBe(eventos.length);
    expect(new Set(demo.etapas.map((e) => e.titulo))).toEqual(new Set(eventos.map((e) => e.etapa)));
    expect(adulteracao.detectada).toBe(true);
    expect(adulteracao.falhaEm).toBe(adulteracao.sequenciaAlterada);
  });

  it("mostra o aviso de dados fictícios e só cita artigos conferidos", () => {
    expect(demo.aviso).toBe(AVISO_DEMONSTRACAO);
    const artigos = [...tudo.matchAll(/arts?\.\s*(\d+)/gi)].map((m) => m[1]);
    expect(artigos.length).toBeGreaterThan(0);
    for (const a of artigos) expect(["6", "12", "18", "23"]).toContain(a);
    expect(tudo).not.toMatch(/ac[óo]rd[ãa]o/i);
    expect(tudo).not.toMatch(/(?<![\d.])80\.000|80 mil/);
    expect(tudo).not.toMatch(/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/); // nenhum identificador com formato de CNPJ
    expect(tudo).not.toMatch(/TCE|TCU|CGU/);
  });
});

describe("superfície pública", () => {
  const app = join(dirname(fileURLToPath(import.meta.url)), "..", "app");

  it("não há middleware/proxy: a guarda de sessão continua nos layouts autenticados", () => {
    for (const nome of ["middleware.ts", "proxy.ts"]) expect(existsSync(join(app, "..", nome)), nome).toBe(false);
    for (const grupo of ["(orgao)", "empresa"]) expect(existsSync(join(app, grupo, "layout.tsx")), grupo).toBe(true);
  });

  it("fora dos grupos autenticados só existem a raiz, /login e /demonstracao", () => {
    const publicas = readdirSync(app, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !["(orgao)", "empresa", "api"].includes(d.name))
      .map((d) => d.name)
      .sort();
    expect(publicas).toEqual(["demonstracao", "login"]);
    expect(readdirSync(join(app, "demonstracao"))).toEqual(["page.tsx"]);
  });
});
