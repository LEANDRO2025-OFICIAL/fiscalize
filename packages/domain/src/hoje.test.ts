import { describe, expect, it } from "vitest";
import { hojeISO } from "./hoje";

describe("hojeISO", () => {
  it("usa o fuso de São Paulo e não UTC", () => {
    expect(hojeISO(new Date("2026-12-10T02:30:00Z"))).toBe("2026-12-09");
    expect(hojeISO(new Date("2026-12-10T03:00:00Z"))).toBe("2026-12-10");
    expect(hojeISO(new Date("2026-12-10T23:59:00Z"))).toBe("2026-12-10");
  });
  it("vira o mês e o ano pelo fuso", () => {
    expect(hojeISO(new Date("2027-01-01T01:00:00Z"))).toBe("2026-12-31");
    expect(hojeISO(new Date("2026-03-01T02:00:00Z"))).toBe("2026-02-28");
  });
  it("aceita outro fuso", () => {
    expect(hojeISO(new Date("2026-12-10T02:30:00Z"), "UTC")).toBe("2026-12-10");
    expect(hojeISO(new Date("2026-12-10T23:30:00Z"), "Asia/Tokyo")).toBe("2026-12-11");
  });
  it("sem argumentos devolve AAAA-MM-DD", () => {
    expect(hojeISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
