import type { NextConfig } from "next";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

// O Next só lê .env de apps/web; as variáveis do monorepo ficam na raiz.
const envRaiz = resolve(process.cwd(), "../../.env");
if (existsSync(envRaiz)) process.loadEnvFile(envRaiz);

// Origem do S3 (Neon Object Storage etc.) liberada no CSP para upload/visualização por URL assinada.
const s3Origem = (() => {
  try { return process.env.S3_ENDPOINT ? new URL(process.env.S3_ENDPOINT).origin : ""; } catch { return ""; }
})();

const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://tiles.openfreemap.org https://s3.amazonaws.com ${s3Origem}`,
  "font-src 'self' data:",
  `connect-src 'self' https://tiles.openfreemap.org https://s3.amazonaws.com ${s3Origem}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const cabecalhosSeguranca = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: cabecalhosSeguranca }];
  },
  serverExternalPackages: ["pdfkit"],
  transpilePackages: ["@contratacao/db", "@contratacao/domain", "@contratacao/audit", "@contratacao/esfinge"],
};

export default nextConfig;
