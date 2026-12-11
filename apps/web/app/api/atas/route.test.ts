import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { registrarEvento } from "@contratacao/db/auditoria";
import { comOrganizacao, type Tx } from "@contratacao/db/client";
import { ataConsumo, ataEvento, ataItem, ataRegistroPreco, contrato, itemContratado } from "@contratacao/db/schema";
import { getSessao, type Sessao } from "@/lib/sessao";
import { GET, POST } from "./route";
import { GET as detalhar } from "./[id]/route";
import { POST as incluirItens } from "./[id]/itens/route";
import { POST as consumir } from "./[id]/consumos/route";
import { POST as evento } from "./[id]/eventos/route";
import { POST as gerarContrato } from "./[id]/contrato/route";
import { GET as exportar } from "../exportar/[lista]/route";

vi.mock("@/lib/sessao", () => ({ getSessao: vi.fn() }));
vi.mock("@contratacao/db/client", () => ({ comOrganizacao: vi.fn() }));
vi.mock("@contratacao/db/auditoria", () => ({ registrarEvento: vi.fn() }));

const id = "10000000-0000-4000-8000-000000000001";
const itemId = "10000000-0000-4000-8000-000000000002";
const contratoId = "10000000-0000-4000-8000-000000000003";
const sessao: Sessao = {
  usuarioId: "10000000-0000-4000-8000-000000000004",
  organizacaoId: "10000000-0000-4000-8000-000000000005",
  papel: "administrador", sid: "sessao-ficticia",
};
const ata = {
  id, numero: "ARP-01", ano: 2027, objeto: "=Fórmula fictícia", fornecedorNome: "Fornecedor fictício",
  fornecedorCnpj: "00000000000000", dataAssinatura: "2027-01-01", vigenciaFim: "2027-05-31", prorrogadaAte: "2027-06-30",
  situacao: "ativa", organizacaoId: sessao.organizacaoId,
};
const item = {
  id: itemId, ataId: id, numeroItem: 1, descricao: "Item fictício", unidade: "un",
  quantidadeRegistrada: "10.0000", quantidadeConsumida: "4.5000", valorUnitarioCentavos: 200n,
};
const baixa = { ataItemId: itemId, quantidade: "1.25", data: "2027-05-10", documento: "Documento fictício", contratoId };
const geracao = {
  numero: "CT-ATA-01", categoria: "bens", dataAssinatura: "2027-05-10", dataFim: "2027-10-10",
  itens: [{ ataItemId: itemId, quantidade: "1.25" }],
};
const select = vi.fn();
const inserir = vi.fn();
const executarSql = vi.fn();
const dialeto = new PgDialect();
const db = {
  execute: executarSql,
  select: (campos?: object) => ({
    from(tabela: unknown) {
      const resultado = () => select(tabela, campos);
      const cadeia = {
        where: () => Object.assign(Promise.resolve(resultado()), { orderBy: resultado }),
        leftJoin: () => cadeia, innerJoin: () => cadeia,
      };
      return cadeia;
    },
  }),
  insert: (tabela: unknown) => ({
    // Os itens contratados são inseridos sem RETURNING.
    values: (campos: unknown) => tabela === itemContratado ? Promise.resolve(inserir(tabela, campos))
      : { returning: () => inserir(tabela, campos) },
  }),
};

const origem = "https://fiscalize.example";
const contexto = { params: Promise.resolve({ id }) };
function req(caminho: string, corpo?: unknown, origemPost = origem) {
  return new Request(origem + caminho, corpo === undefined ? undefined : {
    method: "POST", headers: { host: "fiscalize.example", origin: origemPost, "content-type": "application/json" },
    body: JSON.stringify(corpo),
  });
}
const postEvento = (corpo: object, origemPost?: string) => evento(req(`/api/atas/${id}/eventos`, corpo, origemPost), contexto);
const detalhe = (ataId = id) => detalhar(req(`/api/atas/${ataId}`), { params: Promise.resolve({ id: ataId }) });
const postConsumo = (corpo = baixa) => consumir(req(`/api/atas/${id}/consumos`, corpo), contexto);
const postContrato = (corpo = geracao) => gerarContrato(req(`/api/atas/${id}/contrato`, corpo), contexto);

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("ORIGENS_PERMITIDAS", "");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-05-10T12:00:00Z"));
  vi.mocked(getSessao).mockResolvedValue(sessao);
  vi.mocked(comOrganizacao).mockImplementation((_org, fn) => fn(db as unknown as Tx));
  select.mockImplementation((tabela, campos) => {
    if (tabela === ataRegistroPreco) return campos ? [{ ata, item }] : [ata];
    if (tabela === ataItem) return [item];
    if (tabela === ataConsumo) return [{ consumo: { ...baixa, id: itemId }, numeroItem: 1, numeroContrato: "CT-01" }];
    return [];
  });
  inserir.mockImplementation((tabela, campos) => {
    if (tabela === ataConsumo) return [{ ...campos[0], id: itemId }];
    return [{ id: tabela === contrato ? contratoId : id }];
  });
  executarSql.mockResolvedValue([{ id: itemId }]);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

describe("rotas de atas", () => {
  it("aplica origem e permissões em todas as gravações", async () => {
    const rotas = [
      () => POST(req("/api/atas", ata, "https://outro.example")),
      () => incluirItens(req(`/api/atas/${id}/itens`, {}, "https://outro.example"), contexto),
      () => consumir(req(`/api/atas/${id}/consumos`, baixa, "https://outro.example"), contexto),
      () => gerarContrato(req(`/api/atas/${id}/contrato`, geracao, "https://outro.example"), contexto),
    ];
    for (const rota of rotas) expect((await rota()).status).toBe(403);
    expect(getSessao).not.toHaveBeenCalled();

    vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "fornecedor" });
    expect((await GET(req("/api/atas"))).status).toBe(403);
    expect((await detalhe()).status).toBe(403);
    vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "fiscal" });
    expect((await POST(req("/api/atas", ata))).status).toBe(403);
    expect((await incluirItens(req(`/api/atas/${id}/itens`, {}), contexto)).status).toBe(403);
    expect((await postContrato()).status).toBe(403);
    vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "leitor" });
    expect((await postConsumo()).status).toBe(403);
    expect(comOrganizacao).not.toHaveBeenCalled();
  });

  it("lista, detalha e protege células de texto na exportação", async () => {
    expect((await detalhe("invalido")).status).toBe(404);
    const resposta = await GET(req("/api/atas?q=formula&situacao=a_vencer"));
    expect(await resposta.json()).toMatchObject({ atas: [{ id, consumoPercentual: 45, vigencia: { fim: ata.prorrogadaAte } }] });
    expect(await (await GET(req("/api/atas?situacao=vencida"))).json()).toEqual({ atas: [] });
    expect(await (await detalhe()).json()).toMatchObject({
      ata: { itens: [{ quantidadeSaldo: "5.5000" }], consumos: [{ numeroContrato: "CT-01", documento: baixa.documento }] },
    });
    const csv = await exportar(req("/api/exportar/atas?q=formula"), { params: Promise.resolve({ lista: "atas" }) });
    expect(csv.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(await csv.text()).toContain(";2027;'=Fórmula fictícia;");
    select.mockReturnValue([]);
    expect((await detalhe()).status).toBe(404);
    expect(comOrganizacao).toHaveBeenCalledWith(sessao.organizacaoId, expect.any(Function));
  });

  it("cadastra a ata com dados do órgão da sessão e audita", async () => {
    expect((await POST(req("/api/atas", { ...ata, prorrogadaAte: "2027-04-10" }))).status).toBe(422);
    expect((await POST(req("/api/atas", { ...ata, dataAssinatura: "2027-02-29" }))).status).toBe(422);
    const resposta = await POST(req("/api/atas", { ...ata, organizacaoId: contratoId, criadoPor: itemId }));
    expect(resposta.status).toBe(201);
    expect(inserir).toHaveBeenCalledWith(ataRegistroPreco, expect.objectContaining({ organizacaoId: sessao.organizacaoId, criadoPor: sessao.usuarioId }));
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({ entidade: "ata_registro_preco", entidadeId: id }), db);
  });

  it("valida e insere um lote parametrizado em uma única operação", async () => {
    const entrada = { ...item, valorUnitarioCentavos: "200" };
    const post = (itens: typeof entrada[]) => incluirItens(req(`/api/atas/${id}/itens`, { itens }), contexto);
    expect((await post([entrada, entrada])).status).toBe(422);
    expect((await post([{ ...entrada, quantidadeRegistrada: "0.00001" }])).status).toBe(422);
    expect((await post([entrada, { ...entrada, numeroItem: 2 }])).status).toBe(201);
    expect(executarSql).toHaveBeenCalledTimes(1);
    const { sql, params } = dialeto.sqlToQuery(executarSql.mock.calls[0]![0]);
    expect(sql).toContain("VALUES ($1, $2, $3, $4, $5, $6), ($7, $8, $9, $10, $11, $12)");
    expect(params).toContain("Item fictício");
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({ entidade: "ata_item" }), db);
  });

  it("aceita consumo por fiscal, recusa item ou contrato externo e informa saldo disputado", async () => {
    vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "fiscal" });
    expect((await postConsumo()).status).toBe(404);
    expect((await postConsumo({ ...baixa, quantidade: "0" })).status).toBe(422);
    expect((await postConsumo({ ...baixa, data: "2027-05-11" })).status).toBe(422);
    expect(inserir).not.toHaveBeenCalled();
    const padrao = select.getMockImplementation()!;
    select.mockImplementation((tabela, campos) => tabela === contrato ? [{ id: contratoId }] : padrao(tabela, campos));
    expect((await postConsumo()).status).toBe(201);
    expect(inserir).toHaveBeenCalledWith(ataConsumo, [expect.objectContaining({ ...baixa, criadoPor: sessao.usuarioId })]);
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({ entidade: "ata_consumo" }), db);
    inserir.mockRejectedValueOnce({ code: "23514", constraint_name: "ata_consumo_saldo" });
    expect((await postConsumo()).status).toBe(409);
  });

  it("gera contrato com preço e fornecedor da ata e baixa dos itens na mesma transação", async () => {
    expect((await postContrato({ ...geracao, itens: [...geracao.itens, ...geracao.itens] })).status).toBe(422);
    expect((await postContrato()).status).toBe(201);
    expect(inserir).toHaveBeenCalledWith(contrato, expect.objectContaining({ fornecedorNome: ata.fornecedorNome, valorGlobal: "2.50" }));
    expect(inserir).toHaveBeenCalledWith(itemContratado, [expect.objectContaining({
      contratoId, descricao: item.descricao, quantidadeTotal: "1.25", valorUnitario: "2.00",
    })]);
    expect(inserir).toHaveBeenCalledWith(ataConsumo, [expect.objectContaining({ contratoId, ataItemId: itemId, quantidade: "1.25" })]);
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({ entidade: "contrato", payload: expect.objectContaining({ origem: "ata", ataId: id }) }), db);
    expect(comOrganizacao).toHaveBeenCalledTimes(1);
  });
  it("registra eventos com motivo, audita e reflete a vigência efetiva na lista e no detalhe", async () => {
    const prorrogacao = { tipo: "prorrogacao", prorrogadaAte: "2027-07-30", motivo: "Termo de prorrogação fictício" };
    const cancelamento = { tipo: "cancelamento", motivo: "Cancelamento fictício" };
    expect((await postEvento(prorrogacao, "https://externo.example")).status).toBe(403);
    vi.mocked(getSessao).mockResolvedValueOnce({ ...sessao, papel: "fiscal" });
    expect((await postEvento(prorrogacao)).status).toBe(403);
    expect((await postEvento({ ...prorrogacao, motivo: " " })).status).toBe(422);
    expect((await postEvento({ ...prorrogacao, prorrogadaAte: "2027-02-29" })).status).toBe(422);
    expect((await postEvento({ ...prorrogacao, prorrogadaAte: ata.prorrogadaAte })).status).toBe(409);

    vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel: "controlador" });
    expect((await postEvento(prorrogacao)).status).toBe(201);
    expect(inserir).toHaveBeenLastCalledWith(ataEvento, {
      ...prorrogacao, ataId: id, organizacaoId: sessao.organizacaoId, criadoPor: sessao.usuarioId,
    });
    expect((await postEvento(cancelamento)).status).toBe(201);
    expect(registrarEvento).toHaveBeenLastCalledWith(expect.objectContaining({
      entidade: "ata_evento", payload: { ...cancelamento, ataId: id, prorrogadaAte: null },
    }), db);

    const padrao = select.getMockImplementation()!;
    select.mockImplementation((tabela, campos) => tabela === ataEvento ? [
      { ...prorrogacao, ataId: id }, { ...cancelamento, ataId: id },
    ] : padrao(tabela, campos));
    expect((await postEvento(prorrogacao)).status).toBe(409);
    expect((await postContrato()).status).toBe(409);
    expect(await (await detalhe()).json()).toMatchObject({
      ata: { situacao: "cancelada", vigencia: { fim: prorrogacao.prorrogadaAte } },
    });
    expect(await (await GET(req("/api/atas?situacao=cancelada"))).json()).toMatchObject({
      atas: [{ id, estado: "cancelada", prorrogadaAte: prorrogacao.prorrogadaAte }],
    });
    select.mockReturnValue([]);
    expect((await postEvento(cancelamento)).status).toBe(404);
  });

});
