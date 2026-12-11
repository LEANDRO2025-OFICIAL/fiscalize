import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { comOrganizacao, type Tx } from "@contratacao/db/client";
import { registrarEvento } from "@contratacao/db/auditoria";
import { ataConsumo, ataEvento, ataItem, ataRegistroPreco, contrato } from "@contratacao/db/schema";
import { atas, hojeISO } from "@contratacao/domain";
import { erroDoBanco, VIOLACAO_UNICIDADE } from "@/lib/erro-banco";
import { semAcento } from "@/lib/busca";
import { uuidValido } from "@/lib/planejamento-controle";
import { getSessao, type Sessao } from "@/lib/sessao";

export function podeCadastrarAta(papel: Sessao["papel"]) {
  return papel === "administrador" || papel === "controlador";
}
export function podeConsumirAta(papel: Sessao["papel"]) {
  return podeCadastrarAta(papel) || papel === "fiscal";
}

export const rotuloVigenciaAta = { vigente: "Vigente", a_vencer: "A vencer em 90 dias", vencida: "Vencida", cancelada: "Cancelada" } as const;
export const rotuloSaldoAta = { normal: "Normal", acima_de_80: "Acima de 80%", esgotado: "Esgotado" } as const;
export const referenciasAta = "Vigência, prorrogação e adesão: [PREENCHER referência legal a conferir]";

export const recusaAta = (erro: string, status = 422) => Response.json({ erro }, { status });
export const ataNaoEncontrada = () => recusaAta("Ata não encontrada.", 404);

export async function comAcessoAtas(executar: (sessao: Sessao) => Promise<Response>, acesso: "leitura" | "cadastro" | "consumo" = "leitura") {
  const sessao = await getSessao();
  if (sessao.papel === "fornecedor" || (acesso === "cadastro" && !podeCadastrarAta(sessao.papel))
    || (acesso === "consumo" && !podeConsumirAta(sessao.papel))) return recusaAta("Sem permissão para esta operação na ata.", 403);
  try {
    return await executar(sessao);
  } catch (erro) {
    const banco = erroDoBanco(erro);
    if (banco.restricao === "ata_evento_vigencia") return recusaAta("A ata foi cancelada ou a nova data não amplia a vigência atual.", 409);
    if (banco.restricao === "ata_consumo_saldo") return recusaAta("Saldo insuficiente, ata cancelada ou consumo fora da vigência.", 409);
    if (banco.codigo === VIOLACAO_UNICIDADE && banco.restricao?.startsWith("ata_")) {
      return recusaAta("Já há um cadastro com essa numeração.", 409);
    }
    throw erro;
  }
}

export async function eventosDasAtas(db: Tx, org: string, ids: string[]) {
  const porAta = new Map<string, (atas.EventoAta & { id: string; motivo: string; criadoEm: Date })[]>();
  if (!ids.length) return porAta;
  const eventos = await db.select().from(ataEvento).where(and(eq(ataEvento.organizacaoId, org), inArray(ataEvento.ataId, ids)))
    .orderBy(desc(ataEvento.criadoEm), ataEvento.id);
  for (const { ataId, id, tipo, prorrogadaAte, motivo, criadoEm } of eventos) {
    const historico = porAta.get(ataId) ?? [];
    if (tipo === "cancelamento") historico.push({ id, tipo, prorrogadaAte: null, motivo, criadoEm });
    else if (prorrogadaAte) historico.push({ id, tipo, prorrogadaAte, motivo, criadoEm });
    porAta.set(ataId, historico);
  }
  return porAta;
}

export async function buscarAta(db: Tx, org: string, id: string) {
  if (!uuidValido(id)) return undefined;
  const [ata] = await db.select().from(ataRegistroPreco).where(and(eq(ataRegistroPreco.id, id), eq(ataRegistroPreco.organizacaoId, org)));
  if (!ata) return undefined;
  const eventos = (await eventosDasAtas(db, org, [id])).get(ata.id) ?? [];
  return { ...ata, ...atas.situacaoEfetiva(ata, eventos), eventos };
}

export async function comAta(id: string, executar: (db: Tx, sessao: Sessao, ata: NonNullable<Awaited<ReturnType<typeof buscarAta>>>) => Promise<Response>,
  acesso: "leitura" | "cadastro" | "consumo" = "leitura") {
  return comAcessoAtas((sessao) => comOrganizacao(sessao.organizacaoId, async (db) => {
    const ata = await buscarAta(db, sessao.organizacaoId, id);
    return ata ? executar(db, sessao, ata) : ataNaoEncontrada();
  }), acesso);
}

function calcularRegistro(ata: typeof ataRegistroPreco.$inferSelect, itens: (typeof ataItem.$inferSelect)[], hoje: string) {
  const calculo = atas.calcularRegistroAta(ata, itens.map((i) => ({ ...i, valorUnitarioCentavos: i.valorUnitarioCentavos.toString() })), hoje);
  const estado: keyof typeof rotuloVigenciaAta = ata.situacao === "cancelada" ? "cancelada" : calculo.vigencia.situacao;
  return { ...ata, ...calculo, estado };
}

export async function listarAtas(db: Tx, org: string, hoje = hojeISO()) {
  const linhas = await db.select({ ata: ataRegistroPreco, item: ataItem })
    .from(ataRegistroPreco).leftJoin(ataItem, eq(ataItem.ataId, ataRegistroPreco.id))
    .where(eq(ataRegistroPreco.organizacaoId, org))
    .orderBy(desc(ataRegistroPreco.ano), ataRegistroPreco.numero, ataItem.numeroItem);
  const grupos = new Map<string, { ata: typeof ataRegistroPreco.$inferSelect; itens: (typeof ataItem.$inferSelect)[] }>();
  for (const { ata, item } of linhas) {
    const grupo = grupos.get(ata.id) ?? { ata, itens: [] };
    if (item) grupo.itens.push(item);
    grupos.set(ata.id, grupo);
  }
  const eventos = await eventosDasAtas(db, org, [...grupos.keys()]);
  return [...grupos.values()].map(({ ata, itens }) =>
    calcularRegistro({ ...ata, ...atas.situacaoEfetiva(ata, eventos.get(ata.id) ?? []) }, itens, hoje));
}

export function filtrarAtas<T extends { estado: string; numero: string; ano: number; objeto: string; fornecedorNome: string; fornecedorCnpj: string }>(
  atas: T[], q: unknown, situacao: unknown,
) {
  const termo = typeof q === "string" ? semAcento(q.trim().slice(0, 120)) : "";
  const filtro = typeof situacao === "string" && Object.hasOwn(rotuloVigenciaAta, situacao) ? situacao : "";
  return atas.filter((a) => (!filtro || a.estado === filtro)
    && (!termo || semAcento(`${a.numero}/${a.ano} ${a.objeto} ${a.fornecedorNome} ${a.fornecedorCnpj}`).includes(termo)));
}

export function buscarItensDaAta(db: Tx, id: string, ids?: string[]) {
  return db.select().from(ataItem).where(and(eq(ataItem.ataId, id), ids ? inArray(ataItem.id, ids) : undefined)).orderBy(ataItem.numeroItem);
}

export async function detalharAta(db: Tx, ata: NonNullable<Awaited<ReturnType<typeof buscarAta>>>, hoje = hojeISO()) {
  const [itens, consumos] = await Promise.all([
    buscarItensDaAta(db, ata.id),
    db.select({ consumo: ataConsumo, numeroContrato: contrato.numero, numeroItem: ataItem.numeroItem })
      .from(ataConsumo).innerJoin(ataItem, eq(ataItem.id, ataConsumo.ataItemId))
      .leftJoin(contrato, and(eq(contrato.id, ataConsumo.contratoId), eq(contrato.organizacaoId, ata.organizacaoId)))
      .where(eq(ataItem.ataId, ata.id)).orderBy(desc(ataConsumo.data), desc(ataConsumo.criadoEm), ataConsumo.id),
  ]);
  return { ...calcularRegistro(ata, itens, hoje), eventos: ata.eventos, consumos: consumos.map(({ consumo, ...v }) => ({ ...consumo, ...v })) };
}

export async function registrarConsumosAta(db: Tx, sessao: Sessao, ataId: string,
  valores: Omit<typeof ataConsumo.$inferInsert, "id" | "criadoEm" | "criadoPor">[]) {
  const ordenados = [...valores].sort((a, b) => a.ataItemId.localeCompare(b.ataItemId));
  const consumos = await db.insert(ataConsumo).values(ordenados.map((v) => ({ ...v, criadoPor: sessao.usuarioId }))).returning();
  for (const c of consumos) {
    await registrarEvento({ organizacaoId: sessao.organizacaoId, atorId: sessao.usuarioId, tipo: "criacao",
      entidade: "ata_consumo", entidadeId: c.id,
      payload: { ataId, ataItemId: c.ataItemId, quantidade: c.quantidade, contratoId: c.contratoId, data: c.data } }, db);
  }
  return consumos;
}

// O app tem INSERT apenas nas colunas de cadastro. O contador e o marco são escritos pelo gatilho.
export function inserirItensAta(db: Tx, ataId: string, itens: { numeroItem: number; descricao: string; unidade: string; quantidadeRegistrada: string; valorUnitarioCentavos: string }[]) {
  const valores = itens.map((i) => sql`(${ataId}, ${i.numeroItem}, ${i.descricao}, ${i.unidade}, ${i.quantidadeRegistrada}, ${i.valorUnitarioCentavos})`);
  return db.execute<{ id: string }>(sql`
    INSERT INTO ata_item (ata_id, numero_item, descricao, unidade, quantidade_registrada, valor_unitario_centavos)
    VALUES ${sql.join(valores, sql`, `)} RETURNING id
  `);
}
