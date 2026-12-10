import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { calcularRisco } from "../../../domain/src/planejamento/risco";
import { COTACOES_DEMO, DETERMINACOES_DEMO, DFD_DEMO, ITENS_PCA_DEMO, classificar } from "../seed/ciclo";

describe("seed do ciclo de demonstração", () => {
  it("classifica o risco igual ao domínio", () => {
    for (const i of ITENS_PCA_DEMO) {
      const d = calcularRisco(i.fatores);
      expect(classificar(i.fatores)).toEqual({ score: d.score, classe: d.classe });
    }
    expect(ITENS_PCA_DEMO.map((i) => classificar(i.fatores).classe)).toContain("alto");
  });

  it("cotações apontam para itens existentes do DFD e todo item tem cotação", () => {
    const indices = new Set(COTACOES_DEMO.map((c) => c.item));
    for (const c of COTACOES_DEMO) expect(c.item).toBeLessThan(DFD_DEMO.itens.length);
    expect(indices.size).toBe(DFD_DEMO.itens.length);
  });

  it("determinações são marcadas como exemplo", () => {
    for (const d of DETERMINACOES_DEMO) expect(d.numero.startsWith("EXEMPLO-")).toBe(true);
  });

  it("não cita município nem órgão real nos dados", () => {
    for (const arq of ["../seed/index.ts", "../seed/ciclo.ts"]) {
      const texto = readFileSync(fileURLToPath(new URL(arq, import.meta.url)), "utf8");
      expect(texto).not.toMatch(/Ant[ôo]nio Jo[ãa]o|Marechal Rondon|\bMS\b|gov\.br\/(?!exemplo)/);
    }
  });
});
