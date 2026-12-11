import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { registrarEvento } from "@contratacao/db/auditoria";
import { comOrganizacao, type Tx } from "@contratacao/db/client";
import { contrato, diarioObra, diarioObraComplemento, evidencia } from "@contratacao/db/schema";
import { gravarArquivo, urlTemporaria } from "@/lib/armazenamento";
import { exigirFiscalDesignado } from "@/lib/designacao";
import { getSessao, type Sessao } from "@/lib/sessao";
import { GET } from "@/app/api/evidencias/[id]/arquivo/route";
import { POST } from "./route";

vi.mock("@/lib/sessao", () => ({ getSessao: vi.fn() }));
vi.mock("@contratacao/db/client", () => ({ comOrganizacao: vi.fn() }));
vi.mock("@contratacao/db/auditoria", () => ({ registrarEvento: vi.fn() }));
vi.mock("@/lib/designacao", () => ({ exigirFiscalDesignado: vi.fn() }));
vi.mock("@/lib/armazenamento", async (original) => ({
  ...(await original<typeof import("@/lib/armazenamento")>()),
  gravarArquivo: vi.fn(), urlTemporaria: vi.fn(),
}));

const ID = "10000000-0000-4000-8000-000000000001";
const DIARIO = "10000000-0000-4000-8000-000000000002";
const COMPLEMENTO = "10000000-0000-4000-8000-000000000003";
const FOTO = "10000000-0000-4000-8000-000000000004";
const sessao: Sessao = {
  usuarioId: "10000000-0000-4000-8000-000000000005",
  organizacaoId: "10000000-0000-4000-8000-000000000006",
  papel: "fiscal", sid: "sessao-de-teste",
};
const ORIGEM = "https://fiscalize.example";
const AGORA = new Date("2026-05-03T12:00:00Z");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=", "base64");
const buscarFotos = vi.fn();
const buscarComplemento = vi.fn();
const bloquearRegistro = vi.fn();
const inserir = vi.fn();
const criada = vi.fn();
const db = {
  select: () => ({
    from: (tabela: unknown) => ({
      where: () => {
        if (tabela === contrato) return [{ numero: "OBRA-01" }];
        if (tabela === diarioObra) return { for: bloquearRegistro };
        if (tabela === diarioObraComplemento) return buscarComplemento();
        if (tabela === evidencia) return buscarFotos();
        throw new Error("Tabela inesperada");
      },
    }),
  }),
  insert: () => ({ values: (dados: unknown) => { inserir(dados); return { returning: criada }; } }),
};

function enviar({
  nome = "obra.png", bytes = PNG, complementoId, origem = ORIGEM, diarioId = DIARIO,
}: { nome?: string; bytes?: Buffer; complementoId?: string; origem?: string; diarioId?: string } = {}) {
  const form = new FormData();
  form.set("arquivo", new Blob([new Uint8Array(bytes)]), nome);
  if (complementoId) form.set("complementoId", complementoId);
  const request = new Request(ORIGEM, {
    method: "POST", headers: { host: new URL(ORIGEM).host, origin: origem }, body: form,
  });
  return POST(request, { params: Promise.resolve({ id: ID, diarioId }) });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(AGORA);
  vi.stubEnv("ORIGENS_PERMITIDAS", "");
  vi.mocked(getSessao).mockResolvedValue(sessao);
  vi.mocked(exigirFiscalDesignado).mockResolvedValue(null);
  vi.mocked(comOrganizacao).mockImplementation((_org, executar) => executar(db as unknown as Tx));
  vi.mocked(gravarArquivo).mockResolvedValue({ chave: "chave", sha256: "a".repeat(64) });
  bloquearRegistro.mockResolvedValue([{ criadoEm: AGORA }]);
  buscarFotos.mockResolvedValue([]);
  buscarComplemento.mockResolvedValue([{ id: COMPLEMENTO }]);
  criada.mockResolvedValue([{ id: FOTO }]);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

describe("fotos do diário de obra", () => {
  it("recusa origem diferente, fornecedor, leitor e fiscal sem designação", async () => {
    expect((await enviar({ origem: "https://outro.example" })).status).toBe(403);
    for (const papel of ["fornecedor", "leitor"] as const) {
      vi.mocked(getSessao).mockResolvedValue({ ...sessao, papel });
      expect((await enviar()).status).toBe(403);
    }
    expect(comOrganizacao).not.toHaveBeenCalled();
    vi.mocked(getSessao).mockResolvedValue(sessao);
    vi.mocked(exigirFiscalDesignado).mockResolvedValue(new NextResponse(null, { status: 403 }));
    expect((await enviar()).status).toBe(403);
    expect(exigirFiscalDesignado).toHaveBeenCalledWith(db, sessao, ID, true);
    expect(gravarArquivo).not.toHaveBeenCalled();
  });

  it.each([
    { nome: "documento.pdf", bytes: Buffer.from("%PDF-") },
    { nome: "foto.webp", bytes: PNG },
    { nome: "foto.png", bytes: PNG.subarray(0, 20) },
  ])("recusa documento, extensão incompatível ou foto truncada ($nome)", async (entrada) => {
    expect((await enviar(entrada)).status).toBe(422);
    expect(gravarArquivo).not.toHaveBeenCalled();
  });

  it("recusa a sexta foto, inclusive em complemento", async () => {
    buscarFotos.mockResolvedValue([1, 2, 3, 4, 5].map((posicao) => ({ posicao })));
    expect((await enviar({ complementoId: COMPLEMENTO })).status).toBe(409);
    expect(gravarArquivo).not.toHaveBeenCalled();
  });

  it("aplica o corte de 48 horas e exige complemento do próprio registro", async () => {
    bloquearRegistro.mockResolvedValue([{ criadoEm: new Date(AGORA.getTime() - 48 * 3600_000) }]);
    expect((await enviar()).status).toBe(409);
    expect(gravarArquivo).not.toHaveBeenCalled();
    buscarComplemento.mockResolvedValueOnce([]);
    expect((await enviar({ complementoId: COMPLEMENTO })).status).toBe(404);
    expect((await enviar({ complementoId: COMPLEMENTO })).status).toBe(201);
    expect(inserir).toHaveBeenCalledWith(expect.objectContaining({ diarioComplementoId: COMPLEMENTO }));
  });

  it("não audita quando o prazo expira durante o envio ao S3", async () => {
    criada.mockResolvedValue([]);
    expect((await enviar()).status).toBe(409);
    expect(registrarEvento).not.toHaveBeenCalled();
  });

  it("grava imagem sem os dados após o fim do arquivo e audita o hash gravado", async () => {
    const resposta = await enviar({ bytes: Buffer.concat([PNG, Buffer.from("GPS fictício")]) });
    expect(resposta.status).toBe(201);
    expect(gravarArquivo).toHaveBeenCalledWith(sessao.organizacaoId, PNG);
    expect(bloquearRegistro).toHaveBeenCalledWith("no key update");
    expect(inserir).toHaveBeenCalledWith(expect.objectContaining({ diarioObraId: DIARIO, diarioFotoPosicao: 1 }));
    expect(registrarEvento).toHaveBeenCalledWith(expect.objectContaining({
      entidadeId: FOTO, atorId: sessao.usuarioId, payload: expect.objectContaining({ sha256: "a".repeat(64) }),
    }), db);
  });

  it("emite link de 120 segundos só depois de verificar a designação", async () => {
    buscarFotos.mockResolvedValue([{ diarioObraId: DIARIO, contratoId: ID, chaveS3: "chave", mime: "image/webp" }]);
    const chamar = () => GET(new Request(ORIGEM), { params: Promise.resolve({ id: FOTO }) });
    vi.mocked(exigirFiscalDesignado).mockResolvedValueOnce(new NextResponse(null, { status: 403 }));
    expect((await chamar()).status).toBe(403);
    expect(urlTemporaria).not.toHaveBeenCalled();
    vi.mocked(urlTemporaria).mockResolvedValue("https://s3.example/foto?assinatura=teste");
    const resposta = await chamar();
    expect(resposta.status).toBe(307);
    expect(resposta.headers.get("cache-control")).toContain("no-store");
    expect(urlTemporaria).toHaveBeenCalledWith("chave", 120, "image/webp");
  });
});
