import { afterEach, expect, it, vi } from "vitest";
import { consultarItensPcaPncp } from "./pca-pncp";

const cnpj = "00000000000000";
const anoPca = 2026;
const unidade = { cnpj, anoPca, sequencialPca: 7, quantidade: 101 };
const registro = { ...unidade, numeroItem: 1, descricao: "Material", valorTotal: 100 };

afterEach(() => vi.unstubAllGlobals());

it("consulta somente o PNCP por HTTPS e compartilha o prazo entre as páginas", async () => {
  const primeiraPagina = Array.from({ length: 100 }, (_, i) => ({ ...registro, numeroItem: i + 1 }));
  const fetch = vi.fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(Response.json([unidade, { ...unidade, sequencialPca: 9 }]))
    .mockResolvedValueOnce(Response.json(primeiraPagina))
    .mockResolvedValueOnce(Response.json([{ ...registro, numeroItem: 101 }]))
    .mockResolvedValueOnce(Response.json([{ ...registro, sequencialPca: 9 }]));
  vi.stubGlobal("fetch", fetch);

  const itens = await consultarItensPcaPncp("00.000.000/0000-00", anoPca);
  expect(itens).toHaveLength(102);
  const base = `https://pncp.gov.br/api/pncp/v1/orgaos/${cnpj}/pca/${anoPca}`;
  expect(fetch.mock.calls.map(([url]) => String(url))).toEqual([
    `${base}/consolidado/unidades?pagina=1&tamanhoPagina=100`,
    `${base}/7/itens?pagina=1&tamanhoPagina=100`,
    `${base}/7/itens?pagina=2&tamanhoPagina=100`,
    `${base}/9/itens?pagina=1&tamanhoPagina=100`,
  ]);
  const sinal = fetch.mock.calls[0]?.[1]?.signal;
  expect(sinal).toBeInstanceOf(AbortSignal);
  for (const [, opcoes] of fetch.mock.calls) {
    expect(opcoes).toMatchObject({ redirect: "error", cache: "no-store", signal: sinal });
  }
});

it.each([204, 404])("informa que o órgão não publicou PCA (HTTP %d)", async (status) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status })));
  await expect(consultarItensPcaPncp(cnpj, anoPca)).rejects.toMatchObject({
    status: 404, message: "O órgão não publicou PCA no PNCP para 2026.",
  });
});

it("distingue indisponibilidade de ausência de publicação", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Falha de rede")));
  await expect(consultarItensPcaPncp(cnpj, anoPca)).rejects.toMatchObject({
    status: 502, message: "Não foi possível consultar o PNCP. Tente novamente mais tarde.",
  });
});

it("interrompe a leitura quando o corpo excede o limite sem Content-Length", async () => {
  const corpo = new ReadableStream({
    start(controle) {
      controle.enqueue(new Uint8Array(8 * 1024 * 1024 + 1));
      controle.close();
    },
  });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(corpo)));
  await expect(consultarItensPcaPncp(cnpj, anoPca)).rejects.toMatchObject({
    status: 422, message: "O PCA excede o limite de 8 MiB por importação.",
  });
});

it("rejeita o plano inteiro acima de 5.000 itens", async () => {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(Response.json([unidade]));
  for (let pagina = 0; pagina < 51; pagina++) {
    fetch.mockResolvedValueOnce(Response.json(Array.from({ length: 100 }, (_, i) => ({
      ...registro, numeroItem: pagina * 100 + i + 1,
    }))));
  }
  vi.stubGlobal("fetch", fetch);
  await expect(consultarItensPcaPncp(cnpj, anoPca)).rejects.toMatchObject({
    status: 422, message: "O PCA excede o limite de 5.000 itens por importação.",
  });
});

it("rejeita itens de outro órgão", async () => {
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(Response.json([unidade]))
    .mockResolvedValueOnce(Response.json([{ ...registro, cnpj: "11111111111111" }])));
  await expect(consultarItensPcaPncp(cnpj, anoPca)).rejects.toMatchObject({ status: 502 });
});
