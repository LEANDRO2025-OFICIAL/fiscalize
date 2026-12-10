import { describe, expect, it } from "vitest";
import { checklistEncerramento, exibirChecklistEncerramento, type DadosChecklistEncerramento } from "./encerramento";

const base: DadosChecklistEncerramento = {
  valorGlobal: "1000.10",
  recebimentos: [],
  medicoes: [],
  obrigacoesPendentes: 0,
  ocorrencias: [],
  penalidades: [],
  garantias: [],
  determinacoes: [],
};

describe("checklistEncerramento", () => {
  it("distingue itens sem pendência, recebimento ausente e itens não aplicáveis", () => {
    const itens = checklistEncerramento(base);
    expect(itens.map(({ chave, situacao }) => [chave, situacao])).toEqual([
      ["recebimento", "pendente"], ["medicoes", "ok"], ["saldo", "ok"], ["obrigacoes", "ok"],
      ["ocorrencias", "ok"], ["penalidades", "ok"], ["garantia", "nao_se_aplica"], ["determinacoes", "nao_se_aplica"],
    ]);
  });

  it("aponta pendências e desconta exclusivamente o líquido aprovado", () => {
    const itens = checklistEncerramento({
      ...base,
      recebimentos: [{ situacao: "conforme", medicaoId: "medicao-1" }, { situacao: "divergente", medicaoId: null }],
      medicoes: [
        { situacao: "aprovada", valorLiquido: "250.05" },
        { situacao: "aprovada", valorLiquido: "200.02" },
        { situacao: "rejeitada", valorLiquido: "200.00" },
        { situacao: "rascunho", valorLiquido: "30.00" },
        { situacao: "submetida", valorLiquido: "50.00" },
      ],
      obrigacoesPendentes: 2,
      ocorrencias: [{ status: "aberta" }, { status: "resolvida" }],
      penalidades: [{ situacao: "sugerida" }, { situacao: "aprovada" }, { situacao: "cumprida" }, { situacao: "cancelada" }],
      garantias: [{ situacao: "vigente" }, { situacao: "liberada" }],
      determinacoes: [{ situacao: "aberta" }, { situacao: "em_tratativa" }, { situacao: "vencida" }, { situacao: "atendida" }],
    });
    expect(itens.filter((item) => item.situacao === "pendente").map((item) => item.chave))
      .toEqual(["recebimento", "medicoes", "obrigacoes", "ocorrencias", "penalidades", "garantia", "determinacoes"]);
    expect(itens).toEqual(expect.arrayContaining([
      expect.objectContaining({ chave: "medicoes", detalhe: "Medições em rascunho ou submetidas: 2." }),
      expect.objectContaining({ chave: "saldo", detalhe: expect.stringContaining("R$ 550,03 (informativo)") }),
      expect.objectContaining({ chave: "ocorrencias", detalhe: "Ocorrências abertas: 1." }),
      expect.objectContaining({ chave: "penalidades", detalhe: "Penalidades em andamento: 2." }),
      expect.objectContaining({ chave: "determinacoes", detalhe: "Determinações vinculadas pendentes: 3." }),
    ]));
  });

  it("reconhece recebimento conforme do contrato e mantém eventual saldo negativo informativo", () => {
    const itens = checklistEncerramento({
      ...base,
      recebimentos: [{ situacao: "conforme", medicaoId: null }],
      medicoes: [{ situacao: "aprovada", valorLiquido: "1100.20" }, { situacao: "rejeitada", valorLiquido: 10 }],
      garantias: [{ situacao: "liberada" }, { situacao: "executada" }],
      determinacoes: [{ situacao: "atendida" }],
    });
    expect(itens.every((item) => item.situacao === "ok")).toBe(true);
    expect(itens.find((item) => item.chave === "saldo")?.detalhe).toContain("-R$ 100,10 (informativo)");
  });
});

describe("exibirChecklistEncerramento", () => {
  it("inclui o limite de 60 dias, contratos vencidos e contratos encerrados", () => {
    const hoje = "2027-01-01";
    expect(exibirChecklistEncerramento({ situacao: "vigente", dataFim: "2027-03-03" }, hoje)).toBe(false);
    expect(exibirChecklistEncerramento({ situacao: "vigente", dataFim: "2027-03-02" }, hoje)).toBe(true);
    expect(exibirChecklistEncerramento({ situacao: "suspenso", dataFim: "2026-12-31" }, hoje)).toBe(true);
    expect(exibirChecklistEncerramento({ situacao: "encerrado", dataFim: "2027-12-31" }, hoje)).toBe(true);
  });
});
