import { describe, expect, it } from "vitest";
import { validarFeriado } from "./feriados";

describe("validarFeriado", () => {
  it("aceita data e descrição", () => expect(validarFeriado({ data: "2026-12-25", descricao: " Natal " })).toEqual({ ok: true, data: "2026-12-25", descricao: "Natal" }));
  it("recusa data inexistente ou fora do formato", () => {
    expect(validarFeriado({ data: "2026-02-30", descricao: "x" })).toMatchObject({ ok: false });
    expect(validarFeriado({ data: "25/12/2026", descricao: "x" })).toMatchObject({ ok: false });
    expect(validarFeriado({ descricao: "x" })).toMatchObject({ ok: false });
  });
  it("recusa descrição vazia", () => expect(validarFeriado({ data: "2026-12-25", descricao: "  " })).toMatchObject({ ok: false }));
});
