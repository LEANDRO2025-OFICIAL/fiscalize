import { describe, it, expect } from "vitest";
import { emitirToken, lerToken } from "./sessao-token";

const S = "segredo-de-teste-com-mais-de-32-caracteres!!";
const agora = 1_000_000;
const c = { u: "u1", o: "o1", s: "s1", e: agora + 100 };

describe("token de sessão com sid", () => {
  it("round-trip e expiração", () => {
    expect(lerToken(emitirToken(c, S), S, agora)).toEqual(c);
    expect(lerToken(emitirToken({ ...c, e: agora - 1 }, S), S, agora)).toBeNull();
  });
  it("recusa assinatura errada, adulteração do corpo e cookie legado sem sid", () => {
    expect(lerToken(emitirToken(c, S), "outro-segredo-com-mais-de-32-caracteres!!", agora)).toBeNull();
    const [corpo, ass] = emitirToken(c, S).split(".");
    const adulterado = Buffer.from(JSON.stringify({ ...c, o: "o2" })).toString("base64url");
    expect(lerToken(`${adulterado}.${ass}`, S, agora)).toBeNull();
    expect(corpo).toBeTruthy();
    const { s: _s, ...legado } = c;
    expect(lerToken(emitirToken(legado as never, S), S, agora)).toBeNull();
    expect(lerToken(undefined, S, agora)).toBeNull();
    expect(lerToken(`${emitirToken(c, S)}.x`, S, agora)).toBeNull();
  });
});
