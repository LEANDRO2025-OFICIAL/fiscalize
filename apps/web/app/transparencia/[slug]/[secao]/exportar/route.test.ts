import { beforeEach, expect, it, vi } from "vitest";
import { listarPortal } from "@/lib/transparencia";
import { criarLimitePortal } from "@/lib/limite-transparencia";
import { GET } from "./route";

vi.mock("@/lib/transparencia", () => ({
  CACHE_PORTAL: "private, max-age=30, must-revalidate",
  listarPortal: vi.fn(),
}));

const url = "https://portal.invalid/transparencia";
const consultar = (slug: string, secao = "pagamentos", q = "") =>
  GET(new Request(`${url}/${slug}/${secao}/exportar?q=${encodeURIComponent(q)}&pagina=4`),
    { params: Promise.resolve({ slug, secao }) });

beforeEach(() => vi.resetAllMocks());

it("exporta os resultados da busca sem limitar à página da interface", async () => {
  vi.mocked(listarPortal).mockResolvedValue({ nome: "Órgão fictício", registros: [{
    posicao: "1", contrato: " =1+1", valor_liquido: "12.50", exigivel_em: "2090-05-10T12:00:00Z",
    pago_em: null, justificativa: null,
  }] });
  const r = await consultar("orgao-teste", "pagamentos", "  contrato  ");
  expect(listarPortal).toHaveBeenCalledWith("orgao-teste", "pagamentos", "contrato", 0, 5001);
  expect(r.status).toBe(200);
  expect(r.headers.get("content-type")).toMatch(/^text\/csv/);
  expect(r.headers.get("cache-control")).toContain("max-age=30");
  expect(await r.text()).toContain("1;' =1+1;12,50");
});

it("responde da mesma forma para endereço inexistente e desligado", async () => {
  vi.mocked(listarPortal).mockResolvedValue(null);
  const a = await consultar("nao-existe");
  const b = await consultar("desligado");
  expect([a.status, b.status]).toEqual([404, 404]);
  expect(a.headers.get("cache-control")).toBe("no-store");
  expect(await a.text()).toBe(await b.text());
  expect((await consultar("orgao-teste", "constructor")).status).toBe(404);
  expect(listarPortal).toHaveBeenCalledTimes(2);
});

it("pede para refinar a busca quando a exportação excede o limite", async () => {
  vi.mocked(listarPortal).mockResolvedValue({ nome: "Órgão fictício", registros: Array(5001).fill({}) });
  expect((await consultar("orgao-teste")).status).toBe(422);
});

it("limita requisições por IP e reabre a janela após um minuto", () => {
  const limitar = criarLimitePortal();
  for (let i = 0; i < 120; i++) expect(limitar("192.0.2.1", 0)).toBe(0);
  expect(limitar("192.0.2.1", 1500)).toBe(59);
  expect(limitar("192.0.2.2", 1500)).toBe(0);
  expect(limitar("192.0.2.1", 60_000)).toBe(0);
});
