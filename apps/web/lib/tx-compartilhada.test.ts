import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Dentro de comOrganizacao a requisição já segura uma conexão do pool. registrarEvento sem `tx`
// abre OUTRA conexão: com 10 requisições simultâneas todas esperam a segunda e o pool trava; além
// disso o evento era gravado fora da transação do dado (trilha sem o dado, ou dado sem a trilha).
const RAIZ = join(__dirname, "..", "app");

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const p = join(dir, nome);
    return statSync(p).isDirectory() ? arquivos(p) : /\.tsx?$/.test(nome) ? [p] : [];
  });
}

/** Argumentos de nível superior de cada chamada registrarEvento( do texto. */
function chamadas(texto: string): { linha: number; args: number }[] {
  const achadas: { linha: number; args: number }[] = [];
  let i = 0;
  for (;;) {
    const j = texto.indexOf("registrarEvento(", i);
    if (j < 0) return achadas;
    let k = j + "registrarEvento(".length, prof = 1, args = 1, aspas: string | null = null, vazio = true;
    for (; prof > 0; k++) {
      const c = texto[k]!;
      if (aspas) { if (c === "\\") k++; else if (c === aspas) aspas = null; continue; }
      if (c === '"' || c === "'" || c === "`") aspas = c;
      else if ("({[".includes(c)) prof++;
      else if (")}]".includes(c)) prof--;
      else if (c === "," && prof === 1) { args++; vazio = true; continue; }
      if (prof > 0 && !/\s/.test(c)) vazio = false;
    }
    achadas.push({ linha: texto.slice(0, j).split("\n").length, args: vazio ? args - 1 : args });
    i = k;
  }
}

describe("trilha de auditoria na mesma transação do dado", () => {
  it("toda rota que abre comOrganizacao passa a transação ao registrarEvento", () => {
    const faltando: string[] = [];
    let conferidas = 0;
    for (const arq of arquivos(RAIZ)) {
      const texto = readFileSync(arq, "utf8");
      if (!texto.includes("comOrganizacao(") || !texto.includes("registrarEvento(")) continue;
      for (const c of chamadas(texto)) {
        conferidas++;
        if (c.args < 2) faltando.push(`${relative(RAIZ, arq)}:${c.linha}`);
      }
    }
    expect(conferidas).toBeGreaterThan(25);
    expect(faltando).toEqual([]);
  });

  it("o analisador conta argumentos de nível superior", () => {
    expect(chamadas("registrarEvento({ a: 1, b: [1, 2] })")).toEqual([{ linha: 1, args: 1 }]);
    expect(chamadas("x;\nregistrarEvento({ a: f(1, 2) }, tx);")).toEqual([{ linha: 2, args: 2 }]);
    expect(chamadas("registrarEvento({\n a: ',' ,\n},\n)")).toEqual([{ linha: 1, args: 1 }]);
  });
});
