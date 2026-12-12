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

// Seed cria usuários com senha conhecida: nunca em produção (salvo opt-out explícito) e sem senha padrão fora de dev/test.
export function validarSeed(env: NodeJS.ProcessEnv = process.env): string {
  if (env.NODE_ENV === "production" && env.SEED_PERMITIR_PRODUCAO !== "1") {
    throw new Error("Seed recusado em produção (defina SEED_PERMITIR_PRODUCAO=1 apenas se tiver certeza).");
  }
  const s = env.SENHA_DEMO;
  if (s && !ambienteLocal(env) && !senhaDemoForte(s)) {
    throw new Error("SENHA_DEMO fraca: fora de desenvolvimento/teste exige no mínimo 12 caracteres com letra, número e símbolo.");
  }
  if (s) return s;
  if (ambienteLocal(env)) return "Demo@2026";
  throw new Error("SENHA_DEMO é obrigatória fora de desenvolvimento/teste.");
}

export function senhaDemoForte(s: string): boolean {
  return s.length >= 12 && /\p{L}/u.test(s) && /\d/.test(s) && /[^\p{L}\d]/u.test(s);
}

// Identidade do órgão e da empresa de demonstração (fictícios) criados pelo seed.
export const ORGAO_DEMO = { nome: "Secretaria Municipal de Obras", cnpj: "00.000.000/0001-01" } as const;
export const SLUG_ORGAO_DEMO = "municipio-exemplo";
export const EMPRESA_DEMO = { nome: "Construtora Exemplo Ltda", cnpj: "00.000.000/0002-02" } as const;

/**
 * Fora de dev/test (produção, staging, NODE_ENV ausente) o seed nunca pode tocar dados reais: só reutiliza o órgão/empresa de demonstração
 * e recusa se algum usuário demo já existir em outra organização (evita redefinir a senha de conta real).
 * Em dev/test não restringe nada.
 */
export function validarAlvoSeed(
  existentes: Array<{ email: string; organizacaoId: string }>,
  esperado: Record<string, string>,
  env: NodeJS.ProcessEnv = process.env,
): void {
  if (ambienteLocal(env)) return;
  for (const u of existentes) {
    if (esperado[u.email] !== u.organizacaoId) {
      throw new Error(`Seed recusado fora de desenvolvimento/teste: o usuário ${u.email} já existe em outra organização.`);
    }
  }
}

/** Fora de dev/test o seed só reutiliza a organização demo; CNPJ fictício já usado por outro nome indica dado real. */
export function validarOrganizacaoDemo(
  existentePorCnpj: { nome: string } | undefined,
  demo: { nome: string; cnpj: string },
  env: NodeJS.ProcessEnv = process.env,
): void {
  if (ambienteLocal(env) || !existentePorCnpj || existentePorCnpj.nome === demo.nome) return;
  throw new Error(`Seed recusado: já existe uma organização com o CNPJ fictício ${demo.cnpj} e outro nome ("${existentePorCnpj.nome}"). Remova-a ou use um banco de demonstração; o seed não sobrescreve dados existentes.`);
}
