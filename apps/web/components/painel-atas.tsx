import { atas } from "@contratacao/domain";
import { Selo } from "@/components/ui";
import { rotuloSaldoAta, rotuloVigenciaAta } from "@/lib/atas";

export const celulaAta = "px-5 py-3";
export const quantidadeExibida = (v: string) => Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 4 });

export function moedaAta(centavos: string) {
  const [reais, fracao] = atas.emReais(centavos).split(".");
  return `R$ ${BigInt(reais!).toLocaleString("pt-BR")},${fracao}`;
}

export function VigenciaAta({ estado }: { estado: keyof typeof rotuloVigenciaAta }) {
  return <Selo tom={estado === "vigente" ? "sucesso" : estado === "a_vencer" ? "alerta" : estado === "vencida" ? "erro" : "neutro"}>{rotuloVigenciaAta[estado]}</Selo>;
}

export function BarraConsumoAta({ percentual, saldo }: { percentual: number; saldo: atas.SituacaoSaldo }) {
  return (
    <div className="min-w-28 space-y-1">
      <span className="tabular text-sm font-medium">{percentual.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%</span>
      <progress className={`block h-2 w-full ${saldo === "normal" ? "accent-primario" : "accent-amber-600"}`} aria-label="Percentual consumido" max={100} value={percentual} />
      <span className="block text-xs text-texto-suave">{rotuloSaldoAta[saldo]}</span>
    </div>
  );
}
