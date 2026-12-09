import type { ItemRelatorioRisco } from "@contratacao/db/schema";
import { Selo, Tabela } from "@/components/ui";

export const fatoresDaMatriz = [
  ["criticidade", "Criticidade"], ["dependencia", "Dependência"], ["historico", "Histórico"], ["folga", "Folga"],
] as const;

const classes = {
  alto: { rotulo: "Alto", tom: "erro" },
  medio: { rotulo: "Médio", tom: "alerta" },
  baixo: { rotulo: "Baixo", tom: "sucesso" },
} as const;

export function Risco({ classe }: { classe: ItemRelatorioRisco["classe"] }) {
  const { rotulo, tom } = classes[classe];
  return <Selo tom={tom}>{rotulo}</Selo>;
}

export function MatrizRisco({ itens }: { itens: ItemRelatorioRisco[] }) {
  return (
    <Tabela colunas={["Objeto", ...fatoresDaMatriz.map(([, rotulo]) => rotulo), "Pontuação", "Risco"].map((rotulo) => ({ rotulo }))}>
      {itens.map((item) => (
        <tr key={item.id}>
          <td className="px-5 py-3 font-medium">{item.objeto}</td>
          {fatoresDaMatriz.map(([nome]) => <td key={nome} className="px-5 py-3">{item.fatores[nome]}</td>)}
          <td className="px-5 py-3 tabular">{item.score.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td>
          <td className="px-5 py-3"><Risco classe={item.classe} /></td>
        </tr>
      ))}
    </Tabela>
  );
}
