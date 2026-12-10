import { describe, expect, it } from "vitest";
import { consolidarPrazos, dobrarLinhaIcs, escaparTextoIcs, gerarIcs, situacaoPorDias, type PrazoAgenda } from "./index";

const p = (id: string, data: string, titulo = "T", origem: PrazoAgenda["origem"] = "contrato"): PrazoAgenda => ({ origem, id, titulo, data, href: `/x/${id}` });

describe("consolidarPrazos", () => {
  it("ordena por data e calcula dias", () => {
    const r = consolidarPrazos([p("b", "2026-12-20"), p("a", "2026-12-01")], "2026-12-10");
    expect(r.map((x) => x.id)).toEqual(["a", "b"]);
    expect(r[0]!.diasRestantes).toBe(-9);
    expect(r[1]!.diasRestantes).toBe(10);
  });
  it("limites de situação", () => {
    expect(situacaoPorDias(-1)).toBe("vencido");
    expect(situacaoPorDias(0)).toBe("hoje");
    expect(situacaoPorDias(1)).toBe("7dias");
    expect(situacaoPorDias(7)).toBe("7dias");
    expect(situacaoPorDias(8)).toBe("30dias");
    expect(situacaoPorDias(30)).toBe("30dias");
    expect(situacaoPorDias(31)).toBe("futuro");
  });
  it("classifica por data de hoje, atravessando virada de ano", () => {
    const r = consolidarPrazos([p("a", "2027-01-02")], "2026-12-31");
    expect(r[0]).toMatchObject({ diasRestantes: 2, situacao: "7dias" });
  });
});

describe("iCalendar", () => {
  const agora = new Date("2026-12-10T12:34:56.789Z");
  it("escapa vírgula, ponto e vírgula, barra e quebra", () => {
    expect(escaparTextoIcs("a,b;c\\d\ne")).toBe("a\\,b\;c\\\\d\\ne");
  });
  it("dobra linhas em 75 octetos sem cortar UTF-8", () => {
    const l = "SUMMARY:" + "ção ".repeat(60);
    const dobrada = dobrarLinhaIcs(l).split("\r\n");
    expect(dobrada.length).toBeGreaterThan(1);
    for (const x of dobrada) expect(Buffer.byteLength(x, "utf8")).toBeLessThanOrEqual(75);
    expect(dobrada.slice(1).every((x) => x.startsWith(" "))).toBe(true);
    expect(dobrada.map((x, i) => (i ? x.slice(1) : x)).join("")).toBe(l);
  });
  it("usa CRLF, evento de dia inteiro, UID estável e DTSTAMP de agora", () => {
    const ics = gerarIcs([p("1", "2026-12-31", "Vigência, fim", "contrato")], agora);
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(ics).toContain("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n");
    expect(ics).toContain("UID:contrato-1@ciclogov\r\n");
    expect(ics).toContain("DTSTAMP:20261210T123456Z\r\n");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261231\r\n");
    expect(ics).toContain("DTEND;VALUE=DATE:20270101\r\n");
    expect(ics).toContain("SUMMARY:Contrato: Vigência\\, fim\r\n");
    expect(gerarIcs([p("1", "2026-12-31")], agora)).toBe(gerarIcs([p("1", "2026-12-31")], agora));
  });
});
