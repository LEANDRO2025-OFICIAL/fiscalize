import { beforeEach, expect, it, vi } from "vitest";
import { comOrganizacao, type Tx } from "@contratacao/db/client";
import { registrarEvento } from "@contratacao/db/auditoria";
import { getSessao, type Sessao } from "@/lib/sessao";
import { POST } from "./route";

vi.mock("@contratacao/db/client", () => ({ comOrganizacao: vi.fn() }));
vi.mock("@contratacao/db/auditoria", () => ({ registrarEvento: vi.fn() }));
vi.mock("@/lib/sessao", () => ({ getSessao: vi.fn() }));

const sessao: Sessao = { organizacaoId: "org-teste", usuarioId: "usuario-teste", papel: "administrador", sid: "sessao-teste" };
const ler = vi.fn();
const alterar = vi.fn();
const db = {
  select: () => ({ from: () => ({ where: () => ({ for: ler }) }) }),
  update: () => ({ set: (dados: unknown) => ({ where: () => alterar(dados) }) }),
} as unknown as Tx;
function enviar(slug: unknown, origin = "https://portal.invalid") {
  return POST(new Request("https://portal.invalid/api/configuracoes/transparencia", {
    method: "POST", headers: { host: "portal.invalid", origin }, body: JSON.stringify({ slug }),
  }));
}

beforeEach(() => {
  vi.resetAllMocks();
  ler.mockResolvedValue([{ slug: null }]);
  vi.mocked(getSessao).mockResolvedValue(sessao);
  vi.mocked(comOrganizacao).mockImplementation((_id, fn) => fn(db));
});

it("rejeita origem externa, papel sem permissão e slug inválido antes de acessar o banco", async () => {
  expect((await enviar("orgao-teste", "https://externo.invalid")).status).toBe(403);
  expect(getSessao).not.toHaveBeenCalled();
  vi.mocked(getSessao).mockResolvedValueOnce({ ...sessao, papel: "controlador" });
  expect((await enviar("orgao-teste")).status).toBe(403);
  expect((await enviar("../orgao")).status).toBe(422);
  expect((await enviar("demonstracao")).status).toBe(422);
  expect(comOrganizacao).not.toHaveBeenCalled();
});

it("grava o endereço e audita ativação e desligamento na mesma transação", async () => {
  expect(await (await enviar("orgao-teste")).json()).toEqual({ slug: "orgao-teste" });
  expect(comOrganizacao).toHaveBeenCalledWith(sessao.organizacaoId, expect.any(Function));
  expect(alterar).toHaveBeenCalledWith({ slugPublico: "orgao-teste" });
  expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({
    atorId: sessao.usuarioId, payload: { anterior: null, atual: "orgao-teste" },
  }), db);
  ler.mockResolvedValue([{ slug: "orgao-teste" }]);
  expect(await (await enviar("")).json()).toEqual({ slug: null });
  expect(alterar).toHaveBeenLastCalledWith({ slugPublico: null });
  expect(registrarEvento).toHaveBeenLastCalledWith(expect.objectContaining({
    payload: { anterior: "orgao-teste", atual: null },
  }), db);
});

it("responde 409 para endereço em uso sem registrar evento", async () => {
  alterar.mockRejectedValue({ code: "23505", constraint_name: "organizacao_slug_publico_uq" });
  expect((await enviar("orgao-teste")).status).toBe(409);
  expect(registrarEvento).not.toHaveBeenCalled();
});
