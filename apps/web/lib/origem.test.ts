import { describe, it, expect } from "vitest";
import { origemPermitida } from "./origem";

const req = (metodo: string, h: Record<string, string>) => new Request("https://app.exemplo/api/x", { method: metodo, headers: h });

describe("checagem de Origin", () => {
  it("GET passa sem Origin", () => expect(origemPermitida(req("GET", {}), [])).toBe(true));
  it("POST same-origin passa (Origin ou Referer)", () => {
    expect(origemPermitida(req("POST", { host: "app.exemplo", origin: "https://app.exemplo" }), [])).toBe(true);
    expect(origemPermitida(req("DELETE", { host: "app.exemplo", referer: "https://app.exemplo/contratos/1" }), [])).toBe(true);
    expect(origemPermitida(req("POST", { "x-forwarded-host": "app.exemplo", host: "interno:3000", origin: "https://app.exemplo" }), [])).toBe(true);
  });
  it("POST cross-origin, sem Origin/Referer, 'null' ou inválido é recusado", () => {
    expect(origemPermitida(req("POST", { host: "app.exemplo", origin: "https://evil.example" }), [])).toBe(false);
    expect(origemPermitida(req("PATCH", { host: "app.exemplo" }), [])).toBe(false);
    expect(origemPermitida(req("PUT", { host: "app.exemplo", origin: "null" }), [])).toBe(false);
    expect(origemPermitida(req("POST", { host: "app.exemplo", origin: "nao-e-url" }), [])).toBe(false);
    expect(origemPermitida(req("POST", { host: "app.exemplo", origin: "https://app.exemplo.evil.example" }), [])).toBe(false);
  });
  it("lista explícita de origens permitidas", () => {
    expect(origemPermitida(req("POST", { host: "app.exemplo", origin: "https://outro.exemplo" }), ["https://outro.exemplo"])).toBe(true);
  });
});
