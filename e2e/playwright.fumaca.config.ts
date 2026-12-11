import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:3000";
const executavel = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;

export default defineConfig({
  testDir: ".",
  testMatch: "fumaca.spec.ts",
  forbidOnly: Boolean(process.env.CI),
  workers: 1,
  reporter: "line",
  use: {
    ...devices["Desktop Chrome"],
    baseURL,
    trace: "off",
    ...(executavel ? { launchOptions: { executablePath: executavel } } : {}),
  },
  webServer: {
    command: "pnpm --filter @contratacao/web start --hostname localhost",
    url: `${baseURL}/login`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
