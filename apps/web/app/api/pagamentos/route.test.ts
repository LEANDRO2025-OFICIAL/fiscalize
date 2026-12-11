import { beforeEach, describe, expect, it, vi } from "vitest";
import { comOrganizacao, type Tx } from "@contratacao/db/client";
import { registrarEvento } from "@contratacao/db/auditoria";
import { contrato } from "@contratacao/db/schema";
import { pagamentos } from "@contratacao/domain";
import { carregarFilaPagamentos, medicoesParaAteste, travarPagamentos } from "@/lib/pagamentos";
import { getSessao, type Sessao } from "@/lib/sessao";
import { GET, POST } from "./route";
import { GET as exportar } from "../exportar/[lista]/route";

vi.mock("@/lib/sessao", () => ({ getSessao: vi.fn() }));
vi.mock("@contratacao/db/client", () => ({ comOrganizacao: vi.fn() }));
vi.mock("@contratacao/db/auditoria", () => ({ registrarEvento: vi.fn() }));
vi.mock("@/lib/pagamentos", async (original) => ({
  ...await original<typeof import("@/lib/pagamentos")>(),
  carregarFilaPagamentos: vi.fn(), medicoesParaAteste: vi.fn(), travarPagamentos: vi.fn(),
}));

const id = "20000000-0000-4000-8000-000000000001";
const segundoId = "20000000-0000-4000-8000-000000000002";
const sessao: Sessao = {
  organizacaoId: "20000000-0000-4000-8000-000000000003", usuarioId: "20000000-0000-4000-8000-000000000004",
  papel: "controlador", sid: "sessao-ficticia",
};
const medicaoId = "20000000-0000-4000-8000-000000000005";
const contratoId = "20000000-0000-4000-8000-000000000006";
const orgao = { medicaoId, contratoId, categoriaContrato: "bens", fonteRecurso: "Tesouro", numeroContrato: "CT-01", numeroMedicao: 1, fornecedor: "Fornecedor fictício" };
const primeiro = {
  id, contratoId, medicaoId, fonteRecurso: "Tesouro", categoria: "bens" as const, exigivelEm: new Date("2027-01-01"),
  pagoEm: null, quebraOrdem: false, justificativaQuebra: null, fornecedor: "=Fórmula fictícia", notaFiscal: "+456",
  numeroContrato: "CT-01", numeroMedicao: 1, valorLiquido: "100.00",
};
const segundo = { ...primeiro, id: segundoId, exigivelEm: new Date("2027-01-02") };
const gravar = vi.fn();
const inserir = vi.fn();
const definirFonte = vi.fn();
const db = {
  insert: () => ({ values: (valores: object) => ({ onConflictDoNothing: () => ({ returning: () => inserir(valores) }) }) }),
  update: (tabela: unknown) => ({
    set: (valores: object) => ({
      where: () => tabela === contrato ? definirFonte(valores) : { returning: () => gravar(valores) },
    }),
  }),
} as unknown as Tx;
const req = (corpo: object, origin = "https://fiscalize.example") => new Request("https://fiscalize.example/api/pagamentos", {
  method: "POST", headers: { host: "fiscalize.example", origin }, body: JSON.stringify(corpo),
});
const csv = () => exportar(new Request("https://fiscalize.example/api/exportar/pagamentos"), { params: Promise.resolve({ lista: "pagamentos" }) });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getSessao).mockResolvedValue(sessao);
  vi.mocked(comOrganizacao).mockImplementation((_org, cb) => cb(db));
  vi.mocked(carregarFilaPagamentos).mockResolvedValue(pagamentos.montarFila([segundo, primeiro], new Date("2027-03-01")));
  vi.mocked(medicoesParaAteste).mockReturnValue(Promise.resolve([orgao]) as unknown as ReturnType<typeof medicoesParaAteste>);
  gravar.mockResolvedValue([{ id }]);
});

describe("API de pagamentos", () => {
  it("nega origem externa e restringe a fila, gravação e CSV ao administrador e controlador", async () => {
    expect((await POST(req({ id }, "https://externo.example"))).status).toBe(403);
    for (const papel of ["fornecedor", "fiscal", "leitor"] as const) {
      vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel });
      expect((await GET()).status).toBe(403);
      expect((await POST(req({ id }))).status).toBe(403);
      expect((await csv()).status).toBe(403);
    }
    expect(comOrganizacao).not.toHaveBeenCalled();
  });

  it("lista a fila e exporta com proteção contra fórmulas", async () => {
    expect(await (await GET()).json()).toMatchObject({ fila: [{ itens: [{ id, posicao: 1, emAlerta: true }, { id: segundoId, posicao: 2 }] }] });
    expect(await (await csv()).text()).toContain(";'=Fórmula fictícia;1;'+456;");
    expect(comOrganizacao).toHaveBeenCalledWith(sessao.organizacaoId, expect.any(Function));
  });

  it("atesta nota para medição aprovada do órgão e audita a exigibilidade", async () => {
    inserir.mockImplementation((valores) => [{ ...valores, id }]);
    const corpo = { acao: "atestar", medicaoId, notaFiscal: " 123 ", categoria: "locacao", organizacaoId: contratoId };
    expect((await POST(req({ ...corpo, notaFiscal: " " }))).status).toBe(422);
    expect((await POST(req({ ...corpo, categoria: "inválida" }))).status).toBe(422);
    expect((await POST(req(corpo))).status).toBe(201);
    expect(travarPagamentos).toHaveBeenCalledWith(db, sessao.organizacaoId);
    expect(medicoesParaAteste).toHaveBeenCalledWith(db, sessao.organizacaoId, medicaoId);
    expect(inserir).toHaveBeenCalledWith(expect.objectContaining({
      medicaoId, contratoId, categoria: "locacao", fonteRecurso: "Tesouro", notaFiscal: "123",
      organizacaoId: sessao.organizacaoId, exigivelEm: expect.any(Date),
    }));
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({ entidade: "pagamento_ordem", payload: expect.objectContaining({ acao: "ateste" }) }), db);
    vi.mocked(medicoesParaAteste).mockReturnValueOnce(Promise.resolve([]) as unknown as ReturnType<typeof medicoesParaAteste>);
    expect((await POST(req(corpo))).status).toBe(404);
  });

  it("define a fonte de um contrato existente no primeiro ateste e protege a fonte já registrada", async () => {
    const corpo = { acao: "atestar", medicaoId, notaFiscal: "123", fonteRecurso: " Convênio " };
    expect((await POST(req(corpo))).status).toBe(409);
    expect(definirFonte).not.toHaveBeenCalled();
    vi.mocked(medicoesParaAteste).mockReturnValueOnce(Promise.resolve([{ ...orgao, fonteRecurso: null }]) as unknown as ReturnType<typeof medicoesParaAteste>);
    inserir.mockImplementation((valores) => [{ ...valores, id }]);
    expect((await POST(req(corpo))).status).toBe(201);
    expect(definirFonte).toHaveBeenCalledWith({ fonteRecurso: "Convênio" });
    expect(inserir).toHaveBeenCalledWith(expect.objectContaining({ fonteRecurso: "Convênio" }));
  });

  it("exige justificativa para a quebra calculada no servidor e grava o pagamento", async () => {
    expect((await POST(req({ id: segundoId, quebraOrdem: false, justificativaQuebra: "x".repeat(29) }))).status).toBe(422);
    expect(gravar).not.toHaveBeenCalled();
    expect((await POST(req({ id: segundoId, justificativaQuebra: "x".repeat(30) }))).status).toBe(200);
    expect(gravar).toHaveBeenLastCalledWith({ pagoEm: expect.any(Date), quebraOrdem: true, justificativaQuebra: "x".repeat(30) });
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({ entidadeId: segundoId, payload: expect.objectContaining({ quebraOrdem: true }) }), db);
    expect((await POST(req({ id, quebraOrdem: true }))).status).toBe(200);
    expect(gravar).toHaveBeenLastCalledWith({ pagoEm: expect.any(Date), quebraOrdem: false, justificativaQuebra: null });
    gravar.mockResolvedValueOnce([]);
    expect((await POST(req({ id }))).status).toBe(409);
    expect((await POST(req({ id: medicaoId }))).status).toBe(404);
  });
});
