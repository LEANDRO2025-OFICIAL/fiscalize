export const categorias = {
  bens: "Fornecimento de bens",
  locacao: "Locações",
  servico: "Prestação de serviços",
  obra: "Realização de obras",
} as const;

export type Categoria = keyof typeof categorias;
export const MINIMO_JUSTIFICATIVA = 30;

export function limiteExigibilidade(agora: Date) {
  return new Date(+agora - 30 * 86_400_000);
}

export function categoriaDoContrato(categoria: string): Categoria {
  if (categoria === "engenharia") return "obra";
  return categoria === "bens" || categoria === "locacao" ? categoria : "servico";
}

export interface Exigibilidade {
  id: string;
  fonteRecurso: string | null;
  categoria: Categoria;
  exigivelEm: Date;
  pagoEm: Date | null;
}

export function montarFila<T extends Exigibilidade>(registros: readonly T[], agora: Date) {
  const limite = limiteExigibilidade(agora);
  const grupos = new Map<string, { fonteRecurso: string | null; categoria: Categoria; registros: T[] }>();
  for (const registro of registros) {
    const { fonteRecurso, categoria } = registro;
    const chave = JSON.stringify([fonteRecurso, categoria]);
    const grupo = grupos.get(chave) ?? { fonteRecurso, categoria, registros: [] };
    grupo.registros.push(registro);
    grupos.set(chave, grupo);
  }
  return [...grupos.values()]
    .sort((a, b) => (a.fonteRecurso ?? "").localeCompare(b.fonteRecurso ?? "", "pt-BR") || a.categoria.localeCompare(b.categoria))
    .map(({ registros, ...grupo }) => {
      registros.sort((a, b) => +a.exigivelEm - +b.exigivelEm || a.id.localeCompare(b.id));
      let posicao = 0;
      return {
        ...grupo,
        itens: registros.map((r) => {
          const pendente = r.pagoEm === null;
          return {
            ...r,
            posicao: pendente ? ++posicao : null,
            emAlerta: pendente && r.exigivelEm < limite,
          };
        }),
      };
    });
}
