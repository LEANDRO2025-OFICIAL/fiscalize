import { describe, expect, it } from "vitest";
import { portaria } from "@contratacao/domain";
import { planejamento } from "@contratacao/domain";
import { equipeParaPortaria, validarMembro } from "./equipe";

describe("validarMembro", () => {
  it("aceita função válida e normaliza o nome", () => {
    expect(validarMembro({ funcao: "gestor", nome: "  Fulano   de Tal ", matricula: " 12 " })).toEqual({ ok: true, funcao: "gestor", nome: "Fulano de Tal", matricula: "12", usuarioId: null });
  });
  it("recusa função desconhecida, nome vazio e usuário malformado", () => {
    expect(validarMembro({ funcao: "chefe", nome: "X" }).ok).toBe(false);
    expect(validarMembro({ funcao: "gestor", nome: "  " }).ok).toBe(false);
    expect(validarMembro({ funcao: "gestor", nome: "X", usuarioId: "abc" }).ok).toBe(false);
  });
});

describe("portaria com a equipe cadastrada", () => {
  const contrato = { numero: "EX-02/2027", objeto: "Serviço de exemplo", dataAssinatura: "2027-02-01", dataFim: "2028-01-31" };
  const base = { contrato, contratada: { nome: "Fornecedor Fictício" } };
  it("usa gestor, fiscais e suplentes cadastrados", () => {
    const equipe = equipeParaPortaria([
      { funcao: "gestor", nome: "Gestor Exemplo", matricula: "10" },
      { funcao: "fiscal_tecnico", nome: "Técnico Exemplo", matricula: null },
      { funcao: "fiscal_administrativo", nome: "Administrativo Exemplo", matricula: "30" },
      { funcao: "gestor_suplente", nome: "Suplente A", matricula: null },
      { funcao: "fiscal_tecnico_suplente", nome: "Suplente B", matricula: "99" },
    ]);
    const md = planejamento.documentoParaMarkdown(portaria.montarPortariaDesignacao({ ...base, ...equipe }));
    expect(md).toContain("Gestor Exemplo, matrícula 10");
    expect(md).toContain("fiscal técnico Técnico Exemplo.");
    expect(md).toContain("Administrativo Exemplo, matrícula 30");
    expect(md).toContain("Suplente A; Suplente B, matrícula 99");
    expect(md).not.toContain("[PREENCHER: nome e matrícula do fiscal técnico]");
  });
  it("sem equipe mantém [PREENCHER]", () => {
    const md = planejamento.documentoParaMarkdown(portaria.montarPortariaDesignacao({ ...base, ...equipeParaPortaria([]) }));
    expect(md).toContain("[PREENCHER: nome, cargo e matrícula do gestor]");
    expect(md).toContain("[PREENCHER: nome e matrícula do fiscal técnico]");
    expect(md).toContain("[PREENCHER: nomes e matrículas dos suplentes]");
  });
});
