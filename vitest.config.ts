import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Mesmo atalho "@/..." do tsconfig de apps/web, para os testes que importam as rotas.
  resolve: { alias: { "@": fileURLToPath(new URL("./apps/web", import.meta.url)) } },
  test: {
    include: [
      "packages/**/*.{test,spec}.?(c|m)[jt]s?(x)",
      "apps/web/lib/**/*.{test,spec}.?(c|m)[jt]s?(x)",
      "apps/web/app/api/**/route.test.ts",
      "apps/web/app/transparencia/**/route.test.ts",
    ],
    exclude: ["**/node_modules/**", "e2e"],
    setupFiles: ["./vitest.setup.ts"],
  },
});