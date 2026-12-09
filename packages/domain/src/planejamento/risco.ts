export interface FatoresRisco {
  criticidade: number;
  dependencia: number;
  historico: number;
  folga: number;
}

export type ClasseRisco = "alto" | "medio" | "baixo";

const nomes = ["criticidade", "dependencia", "historico", "folga"] as const;

export function calcularRisco(fatores: FatoresRisco) {
  for (const nome of nomes) {
    const valor = fatores[nome];
    if (!Number.isFinite(valor) || valor < 1 || valor > 5) {
      throw new Error(`Fator ${nome} deve estar entre 1 e 5`);
    }
  }

  const { criticidade, dependencia, historico, folga } = fatores;
  const score = Math.round((criticidade * dependencia * historico) / (Math.max(folga, 0.1) * 5) * 100) / 100;
  const classe: ClasseRisco = score >= 3 ? "alto" : score >= 1.5 ? "medio" : "baixo";
  return { score, classe, fatores };
}

export function folgaParaEscala(dias: number) {
  if (dias < 0) throw new Error("A folga em dias deve ser maior ou igual a zero.");
  if (dias >= 90) return 5;
  if (dias >= 60) return 4;
  if (dias >= 30) return 3;
  if (dias >= 15) return 2;
  return 1;
}

export function valorParaCriticidade(valor: number) {
  if (valor < 0) throw new Error("O valor deve ser maior ou igual a zero.");
  if (valor >= 1_000_000) return 5;
  if (valor >= 500_000) return 4;
  if (valor >= 100_000) return 3;
  if (valor >= 50_000) return 2;
  return 1;
}
