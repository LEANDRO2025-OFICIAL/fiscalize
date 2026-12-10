import { describe, expect, it } from "vitest";
import { controleDoPainel, contratosDoPainel, exercicioDoPainel, licitacoesDoPainel, painelDoCiclo, planejamentoDoPainel, preparatoriaDoPainel } from "./painel-ciclo";

const HOJE = "2026-12-10";

describe("painel do ciclo", () => {
  it("planejamento usa o exercício corrente e a última versão do plano", () => {
    const itens = [
      { ano: 2026, versao: 1, classeRisco: "alto" },
      { ano: 2026, versao: 2, classeRisco: "alto" },
      { ano: 2026, versao: 2, classeRisco: "baixo" },
      { ano: 2026, versao: 2, classeRisco: null },
      { ano: 2027, versao: 1, classeRisco: "alto" },
    ];
    expect(planejamentoDoPainel(itens, HOJE)).toEqual({ exercicio: 2026, itens: 3, riscoAlto: 1 });
  });

  it("planejamento cai no exercício mais recente quando o corrente não existe", () => {
    const itens = [{ ano: 2024, versao: 1, classeRisco: "alto" }, { ano: 2025, versao: 1, classeRisco: "medio" }];
    expect(exercicioDoPainel(itens, HOJE)).toBe(2025);
    expect(planejamentoDoPainel(itens, HOJE)).toEqual({ exercicio: 2025, itens: 1, riscoAlto: 0 });
  });

  it("planejamento vazio", () => {
    expect(planejamentoDoPainel([], HOJE)).toEqual({ exercicio: null, itens: 0, riscoAlto: 0 });
  });

  it("fase preparatória separa elaboração, concluídos e ETP/TR pendentes", () => {
    const ok = { dfd: "concluida", precos: "concluida", etp: "concluida", tr: "concluida" };
    const r = preparatoriaDoPainel([
      ok,
      { ...ok, tr: "nao_iniciada" },
      { ...ok, etp: "desatualizada" },
      { dfd: "em_andamento", precos: "nao_iniciada", etp: "bloqueada", tr: "bloqueada" },
    ]);
    expect(r).toEqual({ total: 4, emElaboracao: 3, concluidos: 1, pendentesEtpTr: 3 });
  });

  it("licitações em andamento incluem abertas", () => {
    const l = ["aberta", "em_andamento", "homologada", "homologada", "deserta", "cancelada"].map((situacao) => ({ situacao }));
    expect(licitacoesDoPainel(l)).toEqual({ emAndamento: 2, homologadas: 2 });
  });

  it("contratos vencem em 30 dias: limites incluídos, vencidos e não vigentes fora", () => {
    const c = [
      { situacao: "vigente", dataFim: "2026-12-10" },
      { situacao: "vigente", dataFim: "2027-01-09" },
      { situacao: "vigente", dataFim: "2027-01-10" },
      { situacao: "vigente", dataFim: "2026-12-09" },
      { situacao: "suspenso", dataFim: "2026-12-20" },
    ];
    expect(contratosDoPainel(c, HOJE)).toEqual({ vigentes: 4, vencemEm30Dias: 2 });
  });

  it("controle conta abertas e vencidas por situação ou por prazo", () => {
    const r = [
      { situacao: "aberta", prazo: "2026-12-10" },
      { situacao: "aberta", prazo: "2026-12-09" },
      { situacao: "em_tratativa", prazo: "2026-01-01" },
      { situacao: "vencida", prazo: "2026-12-30" },
      { situacao: "atendida", prazo: "2026-01-01" },
    ];
    expect(controleDoPainel(r, HOJE)).toEqual({ abertas: 4, vencidas: 3 });
  });

  it("painelDoCiclo agrega tudo e não depende do relógio", () => {
    const p = painelDoCiclo({ itens: [], processos: [], licitacoes: [], contratos: [], recomendacoes: [] }, HOJE);
    expect(p.controle).toEqual({ abertas: 0, vencidas: 0 });
    expect(p.planejamento.exercicio).toBeNull();
  });
});
