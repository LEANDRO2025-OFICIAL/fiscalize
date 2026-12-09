// Leitura do erro devolvido pelo Postgres (driver postgres.js, com ou sem o invólucro do ORM).

export interface ErroBanco {
  /** SQLSTATE, por exemplo 23503 (chave estrangeira) ou 23505 (unicidade). */
  codigo?: string;
  restricao?: string;
  tabela?: string;
}

export function erroDoBanco(erro: unknown): ErroBanco {
  let atual: unknown = erro;
  for (let nivel = 0; nivel < 4 && atual && typeof atual === "object"; nivel += 1) {
    const e = atual as { code?: unknown; constraint_name?: unknown; table_name?: unknown; cause?: unknown };
    if (typeof e.code === "string" && /^[0-9A-Z]{5}$/.test(e.code)) {
      return {
        codigo: e.code,
        ...(typeof e.constraint_name === "string" && { restricao: e.constraint_name }),
        ...(typeof e.table_name === "string" && { tabela: e.table_name }),
      };
    }
    atual = e.cause;
  }
  return {};
}

export const VIOLACAO_CHAVE_ESTRANGEIRA = "23503";
export const VIOLACAO_UNICIDADE = "23505";

/** Mensagem da recusa de exclusão de licitação ainda referenciada por outro registro. */
export function mensagemLicitacaoEmUso(erro: ErroBanco): string {
  if (erro.tabela === "contrato" || erro.restricao?.startsWith("contrato_")) return "Esta licitação já gerou um contrato e não pode ser excluída.";
  return erro.tabela === "processos_preparatorios" || erro.restricao?.startsWith("processos_preparatorios")
    ? "Esta licitação está vinculada a um processo da fase preparatória. Desvincule a licitação no processo antes de excluí-la."
    : "Esta licitação possui registros vinculados e não pode ser excluída.";
}
