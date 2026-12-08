import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { calcularHashEvento, verificarCadeiaEventos, type EventoVerificavel } from "../hash-cadeia";

const base = { organizacaoId: "00000000-0000-0000-0000-000000000001", tipo: "criacao", entidade: "contrato", entidadeId: "00000000-0000-0000-0000-0000000000aa", atorId: "00000000-0000-0000-0000-0000000000bb", payload: '{"a":1}', criadoEm: new Date("2026-01-02T03:04:05.678Z") };

function cadeia(versoes: number[]): EventoVerificavel[] {
  const out: EventoVerificavel[] = [];
  let anterior: string | null = null;
  versoes.forEach((v, i) => {
    const e = { ...base, versaoHash: v, sequencia: i + 1, hashAnterior: anterior };
    const hash = calcularHashEvento(e);
    out.push({ ...e, hash });
    anterior = hash;
  });
  return out;
}

describe("hash da cadeia versionado", () => {
  it("v1 mantém a fórmula antiga (compatibilidade com eventos já gravados)", () => {
    const antigo = createHash("sha256").update("").update('{"a":1}').update("1").digest("hex");
    expect(calcularHashEvento({ ...base, versaoHash: 1, sequencia: 1, hashAnterior: null })).toBe(antigo);
    expect(calcularHashEvento({ ...base, versaoHash: null, sequencia: 1, hashAnterior: null })).toBe(antigo);
  });
  it("cadeia mista v1 -> v2 verifica", () => {
    expect(verificarCadeiaEventos(cadeia([1, 1, 2, 2]))).toEqual({ ok: true, falhaEm: null });
  });
  it("v1 não cobre os campos extras, v2 cobre", () => {
    const c1 = cadeia([1]);
    expect(verificarCadeiaEventos([{ ...c1[0]!, tipo: "exclusao" }]).ok).toBe(true); // limitação conhecida do v1
  });
  const adulteracoes: Array<[string, Partial<EventoVerificavel>]> = [
    ["organizacaoId", { organizacaoId: "00000000-0000-0000-0000-000000000002" }],
    ["tipo", { tipo: "exclusao" }],
    ["entidade", { entidade: "medicao" }],
    ["entidadeId", { entidadeId: "00000000-0000-0000-0000-0000000000cc" }],
    ["atorId", { atorId: "00000000-0000-0000-0000-0000000000dd" }],
    ["atorId nulo", { atorId: null }],
    ["criadoEm", { criadoEm: new Date("2026-01-02T03:04:05.679Z") }],
    ["payload", { payload: '{"a":2}' }],
    ["hash", { hash: "0".repeat(64) }],
  ];
  for (const [campo, mudanca] of adulteracoes) {
    it(`v2 detecta adulteração de ${campo}`, () => {
      const c = cadeia([2, 2]);
      c[1] = { ...c[1]!, ...mudanca };
      expect(verificarCadeiaEventos(c)).toEqual({ ok: false, falhaEm: 2 });
    });
  }
  it("detecta troca de sequência, hashAnterior e remoção de evento no meio", () => {
    const c = cadeia([2, 2, 2]);
    expect(verificarCadeiaEventos([c[0]!, { ...c[1]!, sequencia: 9 }, c[2]!]).ok).toBe(false);
    expect(verificarCadeiaEventos([c[0]!, c[2]!]).ok).toBe(false);
  });
  it("rebaixamento para v1 depois de um v2 quebra a cadeia, mesmo com hash v1 correto", () => {
    expect(verificarCadeiaEventos(cadeia([1, 2, 1])).ok).toBe(false);
    expect(verificarCadeiaEventos(cadeia([1, 1, 2])).ok).toBe(true);
  });
  it("versão desconhecida falha fechado", () => {
    const c = cadeia([2]);
    expect(verificarCadeiaEventos([{ ...c[0]!, versaoHash: 3 }]).ok).toBe(false);
  });
  it("aceita criadoEm string ISO e sequência string (bigint do banco)", () => {
    const c = cadeia([2]);
    expect(verificarCadeiaEventos([{ ...c[0]!, criadoEm: "2026-01-02T03:04:05.678Z", sequencia: "1" }]).ok).toBe(true);
  });
});
