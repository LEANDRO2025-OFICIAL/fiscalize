// Falha fechado: valores padrão só existem em desenvolvimento/teste explícitos. Em qualquer outro NODE_ENV
// (inclusive ausente ou "production"), a variável é obrigatória.
export function ambienteLocal(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV === "development" || env.NODE_ENV === "test";
}

export function valorOuPadraoLocal(nome: string, padrao: string, env: NodeJS.ProcessEnv = process.env): string {
  const v = env[nome];
  if (v) return v;
  // Durante o build o Next importa os módulos sem as variáveis de runtime; em execução, a ausência derruba o processo.
  if (ambienteLocal(env) || env.NEXT_PHASE === "phase-production-build") return padrao;
  throw new Error(`Variável de ambiente obrigatória ausente: ${nome}`);
}

export function segredoDeSessao(env: NodeJS.ProcessEnv = process.env): string {
  const s = env.AUTH_SECRET ?? "";
  if (s.length >= 32 && !s.startsWith("troque") && !s.startsWith("your-secret")) return s;
  if (ambienteLocal(env)) return "segredo-de-desenvolvimento-inseguro-nao-usar-em-producao";
  throw new Error("AUTH_SECRET ausente ou fraco (mínimo 32 caracteres).");
}
