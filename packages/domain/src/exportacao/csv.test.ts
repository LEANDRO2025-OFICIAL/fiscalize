import { describe, expect, it } from "vitest";
import { formatarDataCsv, gerarCsv } from "./csv";

type L = { t: string | null; n?: number | null };
const col = [{ rotulo: "Texto", valor: (l: L) => l.t }, { rotulo: "Num", valor: (l: L) => l.n ?? null }];
const linhas = (csv: string) => csv.slice(1).split("\r\n");

describe("gerarCsv", () => {
  it("começa com BOM UTF-8, usa ; e CRLF e termina com quebra", () => {
    const csv = gerarCsv(col, [{ t: "a", n: 1 }]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(linhas(csv)).toEqual(["Texto;Num", "a;1", ""]);
    expect(csv.replace(/\r\n/g, "").includes("\n")).toBe(false);
  });
  it("coloca aspas em ; \" e quebra de linha e duplica aspas", () => {
    const csv = gerarCsv(col, [{ t: 'a;b' }, { t: 'diz "oi"' }, { t: "x\ny" }]);
    expect(linhas(csv).slice(1, 4)).toEqual(['"a;b";', '"diz ""oi""";', '"x\ny";']);
  });
  it("neutraliza injeção de fórmula em texto", () => {
    const csv = gerarCsv(col, [{ t: '=HYPERLINK("http://x";"y")' }, { t: "+cmd|' /C calc'!A0" }, { t: "-1+1" }, { t: "@SUM(A1)" }, { t: "\t=1" }, { t: "\r=1" }]);
    const l = linhas(csv);
    expect(l[1]).toBe('"\'=HYPERLINK(""http://x"";""y"")";');
    expect(l[2]).toBe("'+cmd|' /C calc'!A0;");
    expect(l[3]).toBe("'-1+1;");
    expect(l[4]).toBe("'@SUM(A1);");
    expect(csv).toContain("'\t=1;");
    expect(csv).toContain("\"'\r=1\";");
  });
  it("não altera texto comum nem apóstrofo em outra posição", () => {
    expect(linhas(gerarCsv(col, [{ t: "Contrato 1-2" }]))[1]).toBe("Contrato 1-2;");
  });
  it("número negativo como number não recebe apóstrofo e usa vírgula decimal sem milhar", () => {
    const l = linhas(gerarCsv(col, [{ t: "a", n: -1234.5 }, { t: "b", n: 1000000 }, { t: "c", n: 0.1 }]));
    expect(l.slice(1, 4)).toEqual(["a;-1234,5", "b;1000000", "c;0,1"]);
  });
  it("preserva acentos e null vira vazio", () => {
    expect(linhas(gerarCsv(col, [{ t: "ação São João", n: null }]))[1]).toBe("ação São João;");
    expect(gerarCsv(col, [{ t: null }])).toContain("\r\n;\r\n");
  });
  it("sem linhas gera só o cabeçalho", () => {
    expect(gerarCsv(col, [])).toBe("﻿Texto;Num\r\n");
  });
});

describe("formatarDataCsv", () => {
  it("converte AAAA-MM-DD e Date em dd/mm/aaaa", () => {
    expect(formatarDataCsv("2026-03-09")).toBe("09/03/2026");
    expect(formatarDataCsv(new Date("2026-12-01T10:00:00Z"))).toBe("01/12/2026");
    expect(formatarDataCsv(null)).toBe("");
    expect(formatarDataCsv("lixo")).toBe("");
  });
});
