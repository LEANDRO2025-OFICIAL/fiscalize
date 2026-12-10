import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as cadastrar } from "../app/api/contratos/route";
import { GET, POST } from "../app/api/pncp/contratos/route";
import { origemNaturezaPncp } from "./natureza-contrato";

const { getSessao, db, where, values, registrarEvento } = vi.hoisted(() => {
  const where = vi.fn();
  const values = vi.fn();
  return {
    getSessao: vi.fn(),
    db: {
      select: () => ({ from: () => ({ where }) }),
      insert: () => ({ values }),
    },
    where, values, registrarEvento: vi.fn(),
  };
});
vi.mock("@/lib/sessao", () => ({ getSessao }));
vi.mock("@contratacao/db/client", () => ({ comOrganizacao: (_org: string, executar: (tx: typeof db) => unknown) => executar(db) }));
vi.mock("@contratacao/db/auditoria", () => ({ registrarEvento }));

const id = "00000000-0000-4000-8000-000000000001";
const cnpj = "00000000000000";
const controle = `${cnpj}-2-000017/2026`;
const publicado = {
  numeroControlePNCP: controle,
  numeroContratoEmpenho: "17/2026",
  objetoContrato: "Execução de reforma de equipamento de climatização",
  categoriaProcesso: { nome: "Serviços de engenharia" },
  tipoContrato: { nome: "Contrato" },
  niFornecedor: cnpj,
  nomeRazaoSocialFornecedor: "Fornecedor fictício",
  valorGlobal: 1000,
  dataAssinatura: "2026-02-01",
  dataVigenciaFim: "2026-04-30",
};
const requisitar = (corpo: Record<string, unknown>) => new Request("https://fiscalize.test/api/pncp/contratos", {
  method: "POST",
  headers: { host: "fiscalize.test", origin: "https://fiscalize.test", "content-type": "application/json" },
  body: JSON.stringify(corpo),
});
const consulta = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  getSessao.mockResolvedValue({ papel: "administrador", organizacaoId: id, usuarioId: id });
  where.mockResolvedValue([]);
  values.mockReturnValue({ returning: async () => [{ id }] });
  consulta.mockImplementation(async () => Response.json(publicado));
  vi.stubGlobal("fetch", consulta);
});
afterEach(() => vi.unstubAllGlobals());

describe("importação de contratos do PNCP", () => {
  it("consulta o PNCP e grava os campos e o motivo no evento da mesma transação", async () => {
    const resposta = await POST(requisitar({ pncpNumeroControle: controle }));
    expect(resposta.status).toBe(201);
    expect(consulta.mock.calls[0]?.[0].pathname).toBe(`/api/pncp/v1/orgaos/${cnpj}/contratos/2026/17`);
    expect(values).toHaveBeenNthCalledWith(1, expect.objectContaining({
      pncpNumeroControle: controle, continuo: false, reformaEdificioEquipamento: true,
    }));
    const evento = registrarEvento.mock.calls[0]?.[0];
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({
      tipo: "criacao", entidadeId: id, payload: expect.objectContaining({
        naturezaPncp: { continuoInferido: true, reformaInferida: true, motivo: expect.stringContaining("reforma") },
      }),
    }), db);
    const gravado = { continuo: false, reformaEdificioEquipamento: true };
    expect(origemNaturezaPncp({ tipo: evento.tipo, payload: JSON.stringify(evento.payload) }, gravado))
      .toEqual({ continuo: true, reforma: true });
    expect(origemNaturezaPncp({ tipo: "alteracao", payload: '{"campo":"natureza"}' }, gravado))
      .toEqual({ continuo: false, reforma: false });
  });

  it("respeita valores enviados pelo usuário e usa o objeto publicado no cadastro pela tela", async () => {
    const resposta = await cadastrar(requisitar({
      importarPncp: true, pncp: controle, categoria: "servico",
      objeto: "Fornecimento contínuo", continuo: null, reforma: false,
    }));
    expect(resposta.status).toBe(201);
    expect(values).toHaveBeenCalledWith(expect.objectContaining({
      objeto: publicado.objetoContrato, categoria: "servico", continuo: null, reformaEdificioEquipamento: false,
    }));
    expect(registrarEvento.mock.calls[0]?.[0].payload.naturezaPncp)
      .toMatchObject({ continuoInferido: false, reformaInferida: false });
  });

  it("deixa os valores padrão quando o objeto não esclarece a natureza", async () => {
    consulta.mockImplementation(async () => Response.json({ ...publicado, objetoContrato: "Manutenção de equipamento" }));
    const resposta = await cadastrar(requisitar({ importarPncp: true, pncp: controle }));
    expect(resposta.status).toBe(201);
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ continuo: null, reformaEdificioEquipamento: false }));
    expect(registrarEvento.mock.calls[0]?.[0].payload.naturezaPncp)
      .toMatchObject({ continuoInferido: false, reformaInferida: false, motivo: expect.any(String) });
  });

  it("não altera um contrato existente durante a reimportação", async () => {
    where.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id }]);
    const resposta = await POST(requisitar({ pncpNumeroControle: controle }));
    expect(resposta.status).toBe(409);
    expect(await resposta.json()).toMatchObject({ id });
    expect(values).not.toHaveBeenCalled();
    expect(registrarEvento).not.toHaveBeenCalled();
  });

  it("entrega à tela os contratos publicados na busca por CNPJ e ano", async () => {
    consulta.mockImplementation(async () => Response.json({ data: [publicado], totalPaginas: 1, totalRegistros: 1 }));
    const resposta = await GET(new Request(`https://fiscalize.test/api/pncp/contratos?cnpj=${cnpj}&ano=2026`));
    expect(resposta.status).toBe(200);
    expect(consulta.mock.calls[0]?.[0].searchParams.get("cnpjOrgao")).toBe(cnpj);
    expect(await resposta.json()).toMatchObject({
      itens: [{ pncp: controle, objeto: publicado.objetoContrato, fim: publicado.dataVigenciaFim }],
      total: 1,
      totalPaginas: 1,
    });
  });
});
