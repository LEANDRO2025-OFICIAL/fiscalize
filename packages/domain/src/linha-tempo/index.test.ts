import { describe, expect, it } from "vitest";
import { montarLinhaTempo, diaDe, type EventoLinha } from "./index";

const ev = (tipo: EventoLinha["tipo"], data: string, titulo: string): EventoLinha => ({ tipo, data, titulo });

describe("linha do tempo", () => {
  it("ordena por data decrescente com desempate estável", () => {
    const g = montarLinhaTempo([ev("medicao", "2026-03-10", "A"), ev("medicao", "2026-05-01", "B"), ev("recebimento", "2026-03-10", "C"), ev("ocorrencia", "2026-03-10", "D")]);
    expect(g.flatMap((x) => x.itens.map((i) => i.titulo))).toEqual(["B", "A", "C", "D"]);
  });
  it("agrupa por mês em pt-BR", () => {
    const g = montarLinhaTempo([ev("medicao", "2026-03-31", "a"), ev("medicao", "2026-03-01", "b"), ev("medicao", "2025-12-15", "c")]);
    expect(g.map((x) => x.rotulo)).toEqual(["mar/2026", "dez/2025"]);
    expect(g[0]!.itens).toHaveLength(2);
  });
  it("ISO com fuso não muda o dia", () => {
    const g = montarLinhaTempo([ev("auditoria", "2026-03-31T23:30:00-03:00", "x"), ev("auditoria", "2026-04-01T00:10:00+09:00", "y")]);
    expect(g.map((x) => x.rotulo)).toEqual(["abr/2026", "mar/2026"]);
    expect(g[1]!.itens[0]!.dia).toBe("2026-03-31");
    expect(diaDe("2026-01-01T00:00:00.000Z")).toBe("2026-01-01");
  });
  it("marca marcos e fim de vigência futuro como previsto", () => {
    const g = montarLinhaTempo([ev("assinatura", "2025-01-10", "Assinatura"), ev("aditivo", "2025-06-01", "Aditivo"), ev("vigencia", "2027-01-10", "Fim"), ev("medicao", "2025-02-01", "M")], "2026-06-01");
    const todos = g.flatMap((x) => x.itens);
    expect(todos.find((i) => i.titulo === "Fim")).toMatchObject({ marco: true, previsto: true });
    expect(todos.find((i) => i.titulo === "Assinatura")).toMatchObject({ marco: true, previsto: false });
    expect(todos.find((i) => i.titulo === "Aditivo")!.marco).toBe(true);
    expect(todos.find((i) => i.titulo === "M")!.marco).toBe(false);
  });
  it("fim de vigência passado não é previsto; datas inválidas são ignoradas", () => {
    const g = montarLinhaTempo([ev("vigencia", "2026-01-10", "Fim"), ev("medicao", "lixo", "Z")], "2026-06-01");
    expect(g.flatMap((x) => x.itens)).toHaveLength(1);
    expect(g[0]!.itens[0]!.previsto).toBe(false);
  });
});
