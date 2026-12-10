// "Minhas tarefas" (motor puro): junta o que pede ação do usuário a partir de dados já carregados.
// Sem relógio nem banco: "hoje" (AAAA-MM-DD) e o usuário entram por parâmetro.
import { consolidarPrazos } from "../agenda";

export type PapelTarefa = "administrador" | "controlador" | "fiscal" | "fornecedor" | "leitor";
export type TipoTarefa = "medicao_decidir" | "medicao_acompanhar" | "recebimento" | "obrigacao" | "ocorrencia" | "apuracao_imr" | "garantia" | "penalidade";
export type NivelTarefa = "critico" | "atencao" | "info";

export interface Tarefa {
  tipo: TipoTarefa;
  contratoId: string;
  contratoNumero: string;
  descricao: string;
  /** AAAA-MM-DD */
  prazo: string;
  nivel: NivelTarefa;
  link: string;
}

export interface ContratoTarefas {
  id: string;
  numero: string;
  situacao: string;
  fiscalId: string | null;
  /** usuarioId dos membros da equipe (nulos já descartados ou presentes, tanto faz). */
  equipeUsuarioIds: (string | null)[];
  /** Indicadores IMR ativos do contrato. */
  indicadoresAtivos: number;
}

export interface DadosTarefas {
  contratos: ContratoTarefas[];
  /** Medições de qualquer situação ainda não aprovadas (rascunho, submetida, rejeitada) bastam; as outras são ignoradas. */
  medicoes: { id: string; contratoId: string; numero: number; competencia: string; situacao: string; indicadoresApurados: number }[];
  recebimentos: { id: string; contratoId: string; data: string; situacao: string }[];
  obrigacoes: { id: string; contratoId: string; descricao: string; dataLimite: string | null }[];
  ocorrencias: { id: string; contratoId: string; tipo: string; gravidade: string; descricao: string; prazo: string | null; status: string; criadoEm: string }[];
  garantias: { id: string; contratoId: string; vencimento: string; situacao?: string }[];
  penalidades: { id: string; contratoId: string; tipo: string; prazoResposta: string | null; situacao: string }[];
}

export interface UsuarioTarefas {
  id: string;
  papel: PapelTarefa;
}

export const JANELA_OBRIGACAO_DIAS = 15;
export const JANELA_GARANTIA_DIAS = 30;

const curto = (t: string) => (t.length > 80 ? `${t.slice(0, 77)}...` : t);
const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;

/** Mesma regra de designação do fiscal no servidor: designado (fiscalId ou equipe) ou contrato sem nenhuma designação. */
export function fiscalVeContrato(c: Pick<ContratoTarefas, "fiscalId" | "equipeUsuarioIds">, usuarioId: string): boolean {
  if (c.fiscalId === usuarioId) return true;
  if (c.equipeUsuarioIds.some((u) => u === usuarioId)) return true;
  return c.fiscalId === null && !c.equipeUsuarioIds.some((u) => u !== null);
}

/** Contratos que o usuário enxerga: administrador e controlador, todos; fiscal, os designados; os demais papéis, nenhum. */
export function contratosVisiveis(contratos: readonly ContratoTarefas[], usuario: UsuarioTarefas): ContratoTarefas[] {
  if (usuario.papel === "administrador" || usuario.papel === "controlador") return [...contratos];
  if (usuario.papel === "fiscal") return contratos.filter((c) => fiscalVeContrato(c, usuario.id));
  return [];
}

/** Nível por dias até o prazo: vencido ou hoje é crítico; até 7 dias, atenção; depois, informativo. */
function nivelPorDias(dias: number): NivelTarefa {
  if (dias <= 0) return "critico";
  if (dias <= 7) return "atencao";
  return "info";
}

function textoPrazo(dias: number): string {
  if (dias < 0) return `vencido há ${plural(-dias, "dia", "dias")}`;
  if (dias === 0) return "vence hoje";
  return `vence em ${plural(dias, "dia", "dias")}`;
}

export function montarTarefas(dados: DadosTarefas, usuario: UsuarioTarefas, hoje: string): Tarefa[] {
  const contratos = contratosVisiveis(dados.contratos, usuario).filter((c) => c.situacao !== "encerrado");
  const porId = new Map(contratos.map((c) => [c.id, c]));
  const tarefas: Tarefa[] = [];
  const decide = usuario.papel === "administrador" || usuario.papel === "controlador";

  // Dias até a data, pela mesma conta da agenda.
  const dias = (data: string) => consolidarPrazos([{ origem: "contrato", id: "x", titulo: "", data, href: "" }], hoje)[0]!.diasRestantes;

  for (const m of dados.medicoes) {
    const c = porId.get(m.contratoId);
    if (!c) continue;
    const competencia = m.competencia.slice(0, 10);
    if (m.situacao === "submetida") {
      tarefas.push({
        tipo: decide ? "medicao_decidir" : "medicao_acompanhar", contratoId: c.id, contratoNumero: c.numero, prazo: competencia, link: `/medicoes/${m.id}`,
        descricao: decide ? `Decidir a medição ${m.numero}: aguardando aprovação` : `Medição ${m.numero} submetida, aguardando decisão`,
        nivel: decide ? "atencao" : "info",
      });
    }
    if (m.situacao !== "aprovada" && c.indicadoresAtivos > 0 && m.indicadoresApurados < c.indicadoresAtivos) {
      const faltam = c.indicadoresAtivos - m.indicadoresApurados;
      tarefas.push({
        tipo: "apuracao_imr", contratoId: c.id, contratoNumero: c.numero, prazo: competencia, link: `/medicoes/${m.id}`,
        descricao: `Apurar o IMR da medição ${m.numero}: ${plural(faltam, "indicador pendente", "indicadores pendentes")}`,
        nivel: m.situacao === "submetida" ? "atencao" : "info",
      });
    }
  }

  for (const r of dados.recebimentos) {
    const c = porId.get(r.contratoId);
    if (!c || r.situacao !== "pendente") continue;
    tarefas.push({ tipo: "recebimento", contratoId: c.id, contratoNumero: c.numero, prazo: r.data.slice(0, 10), link: "/recebimentos", descricao: "Recebimento pendente de parecer", nivel: dias(r.data) < 0 ? "critico" : "atencao" });
  }

  for (const o of dados.obrigacoes) {
    const c = porId.get(o.contratoId);
    if (!c || !o.dataLimite) continue;
    const d = dias(o.dataLimite);
    if (d > JANELA_OBRIGACAO_DIAS) continue;
    tarefas.push({ tipo: "obrigacao", contratoId: c.id, contratoNumero: c.numero, prazo: o.dataLimite.slice(0, 10), link: `/contratos/${c.id}`, descricao: `${curto(o.descricao)} (${textoPrazo(d)})`, nivel: nivelPorDias(d) });
  }

  for (const o of dados.ocorrencias) {
    const c = porId.get(o.contratoId);
    if (!c || o.status === "resolvida") continue;
    const prazo = (o.prazo ?? o.criadoEm).slice(0, 10);
    const vencida = o.prazo !== null && dias(o.prazo) < 0;
    tarefas.push({
      tipo: "ocorrencia", contratoId: c.id, contratoNumero: c.numero, prazo, link: "/ocorrencias",
      descricao: `Ocorrência aberta (${o.tipo}): ${curto(o.descricao)}${vencida ? ". Prazo vencido" : ""}`,
      nivel: vencida || o.gravidade === "alta" ? "critico" : "atencao",
    });
  }

  for (const g of dados.garantias) {
    const c = porId.get(g.contratoId);
    if (!c || (g.situacao !== undefined && g.situacao !== "vigente")) continue;
    const d = dias(g.vencimento);
    if (d > JANELA_GARANTIA_DIAS) continue;
    tarefas.push({ tipo: "garantia", contratoId: c.id, contratoNumero: c.numero, prazo: g.vencimento.slice(0, 10), link: `/contratos/${c.id}#garantia`, descricao: `Garantia contratual: ${textoPrazo(d)}`, nivel: d <= 7 ? "critico" : "atencao" });
  }

  for (const p of dados.penalidades) {
    const c = porId.get(p.contratoId);
    if (!c || !p.prazoResposta || (p.situacao !== "sugerida" && p.situacao !== "aprovada")) continue;
    const d = dias(p.prazoResposta);
    tarefas.push({ tipo: "penalidade", contratoId: c.id, contratoNumero: c.numero, prazo: p.prazoResposta.slice(0, 10), link: `/contratos/${c.id}/penalidades`, descricao: `Prazo de resposta da penalidade (${p.tipo}): ${textoPrazo(d)}`, nivel: nivelPorDias(d) });
  }

  return tarefas.sort((a, b) => a.prazo.localeCompare(b.prazo) || a.contratoNumero.localeCompare(b.contratoNumero) || a.tipo.localeCompare(b.tipo) || a.descricao.localeCompare(b.descricao));
}

export function contarCriticas(tarefas: readonly Tarefa[]): number {
  return tarefas.filter((t) => t.nivel === "critico").length;
}
