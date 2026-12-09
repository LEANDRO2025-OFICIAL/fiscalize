// Extrai as regras de consistência (capítulo 13) do texto do Manual do e-Sfinge.
// Uso: pnpm --filter @contratacao/esfinge extrair <manual.txt> <fonteId> > src/regras-manual.gerado.ts
// O texto vem de extração por página ("=== PAGINA N ==="), como o feito pelo pypdf.
import { readFileSync } from "node:fs";
import { extrairRegras } from "../src/extrator";

const [, , arquivo, fonteId = "MANUAL-2026-V2"] = process.argv;
if (!arquivo) { console.error("uso: extrair-regras <manual.txt> [fonteId]"); process.exit(1); }
const regras = extrairRegras(readFileSync(arquivo, "utf8"));
process.stdout.write(
  `// GERADO por tools/extrair-regras.ts a partir de ${fonteId}. Não editar à mão: rode o extrator de novo.\n` +
  `import type { RegraManual } from "./extrator";\n\n` +
  `export const FONTE_REGRAS = ${JSON.stringify(fonteId)};\n` +
  `export const REGRAS_MANUAL: RegraManual[] = ${JSON.stringify(regras, null, 1)};\n`,
);
console.error(`${regras.length} regras extraídas`);
