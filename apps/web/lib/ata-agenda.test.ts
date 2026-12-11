import { describe, expect, it } from "vitest";
import { agenda } from "@contratacao/domain";
import { montarAlertas } from "./alertas";
import { montarPrazosDasAtas } from "./ata-agenda";

const prazos = montarPrazosDasAtas([{
  id: "ficticia", numero: "01", ano: 2027, dataAssinatura: "2026-08-01", vigenciaFim: "2027-01-31", prorrogadaAte: "2027-04-10",
}], [{ id: "item", ataId: "ficticia", numero: "01", ano: 2027, numeroItem: 1, dataUltrapassagem: "2027-02-09" }]);

const alertas = (hoje: string) => montarAlertas({ prazos, medicoesSubmetidas: [], contratos: [], aditivos: [] }, hoje);

describe("atas na agenda e nos alertas", () => {
  it("inclui os três marcos e o cruzamento de 80% na agenda e no calendário", () => {
    expect(prazos.map((p) => p.data)).toEqual(["2027-01-10", "2027-02-09", "2027-03-11", "2027-02-09"]);
    expect(agenda.consolidarPrazos(prazos, "2027-02-10").find((p) => p.origem === "ata_consumo")?.situacao).toBe("marco");
    expect(agenda.gerarIcs(prazos, new Date("2027-02-09T10:00:00Z"))).toContain("UID:ata_consumo-item@ciclogov");
  });
  it.each([
    ["2027-01-09", undefined], ["2027-01-10", "90"], ["2027-01-30", "90"], ["2027-02-09", "60"], ["2027-03-11", "30"],
    ["2027-04-10", "30"], ["2027-04-11", undefined],
  ])("mostra a faixa aplicável de vigência em %s", (hoje, marco) => {
    const lista = alertas(hoje).filter((a) => a.origem === "ata_vigencia");
    expect(lista).toHaveLength(marco ? 1 : 0);
    if (marco) expect(lista[0]?.titulo).toContain(`marco de ${marco} dias`);
  });
  it("mostra o consumo acima de 80% a partir do marco e o fim da vigência como crítico", () => {
    expect(alertas("2027-02-08").map((a) => a.origem)).not.toContain("ata_consumo");
    expect(alertas("2027-02-09")).toContainEqual(expect.objectContaining({ origem: "ata_consumo", href: "/atas/ficticia#item-item" }));
    expect(alertas("2027-04-10")[0]).toMatchObject({ origem: "ata_vigencia", nivel: "critico" });
  });
});
