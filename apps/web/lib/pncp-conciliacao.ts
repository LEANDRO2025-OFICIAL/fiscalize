import type { conciliacaoPncp } from "@contratacao/domain";

export const LIMITE_CSV_PNCP = 2 * 1024 * 1024;

export function podeConciliarPncp(papel: string) {
  return papel === "administrador" || papel === "controlador";
}

export type RespostaConciliacaoPncp = Omit<conciliacaoPncp.ResultadoConciliacao, "fundamento" | "nota"> & {
  csv: string;
};
