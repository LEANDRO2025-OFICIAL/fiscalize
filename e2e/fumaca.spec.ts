import { expect, test, type Page } from "@playwright/test";

const NUMERO_CONTRATO = "CT-2025-001";
const TIPO_WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

async function entrar(page: Page, email: string) {
  const senha = process.env.SENHA_DEMO;
  if (!senha) throw new Error("Defina SENHA_DEMO com a senha usada para rodar o seed.");

  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(page.getByRole("heading", { name: "Início", exact: true })).toBeVisible();
}

async function abrirLista(page: Page) {
  await page.getByRole("link", { name: "Contratos", exact: true }).click();
  await expect(page).toHaveURL(/\/contratos$/);
  await expect(page.getByRole("heading", { name: "Contratos", exact: true })).toBeVisible();
  const link = page.getByRole("link", { name: NUMERO_CONTRATO, exact: true });
  await expect(link).toBeVisible();
  return link;
}

test("administrador entra, consulta o contrato e baixa a minuta Word", async ({ page }) => {
  await entrar(page, "admin@exemplo.gov.br");
  const contrato = await abrirLista(page);
  await contrato.click();

  await expect(page).toHaveURL(/\/contratos\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: `Contrato ${NUMERO_CONTRATO}`, exact: true })).toBeVisible();
  for (const nome of ["Garantia contratual", "Riscos da execução", "Cronograma físico-financeiro", "Equipe de fiscalização", "Aditivos"]) {
    await expect(page.getByRole("heading", { name: nome, exact: true })).toBeVisible();
  }

  const aditivos = page.locator("#aditivos");
  await aditivos.getByLabel("Tipo").selectOption("valor");
  await aditivos.getByLabel("Justificativa").fill("Simulação de fumaça");
  await aditivos.getByLabel("Acréscimo (R$)", { exact: true }).fill("123,45");
  await aditivos.getByRole("button", { name: "Simular impacto" }).click();
  await expect(aditivos.getByText(/Acréscimos acumulados:.*123,45/)).toBeVisible();
  await expect(aditivos.getByRole("button", { name: "Registrar aditivo" })).toBeVisible();

  const linkWord = page.getByRole("link", { name: "Baixar Word", exact: true })
    .and(page.locator('a[href$="/minuta?formato=docx"]'));
  await expect(linkWord).toBeVisible();
  const minuta = await linkWord.evaluate(async (link: HTMLAnchorElement) => {
    const resposta = await fetch(link.href, { redirect: "error" });
    const bytes = new Uint8Array(await resposta.arrayBuffer());
    return {
      status: resposta.status,
      tipo: resposta.headers.get("content-type"),
      anexo: resposta.headers.get("content-disposition"),
      assinatura: Array.from(bytes.subarray(0, 4)),
    };
  });
  expect(minuta.status).toBe(200);
  expect(minuta.tipo).toBe(TIPO_WORD);
  expect(minuta.anexo).toMatch(/^attachment; filename="minuta-contrato-[0-9a-f]{8}\.docx"$/);
  expect(minuta.assinatura).toEqual([0x50, 0x4b, 0x03, 0x04]);

  await expect(page.getByRole("link", { name: "Pagamentos", exact: true })).toBeVisible();

  for (const [caminho, titulo] of [
    ["/minhas-tarefas", "Minhas tarefas"],
    ["/alertas", "Alertas"],
    ["/agenda", "Agenda de prazos"],
    ["/pagamentos", "Ordem cronológica de pagamentos"],
    ["/atas", "Atas de registro de preços"],
  ]) {
    await test.step(`Consultar ${titulo}`, async () => {
      const resposta = await page.goto(caminho);
      expect(resposta?.status()).toBe(200);
      await expect(page).toHaveURL(caminho);
      await expect(page.getByRole("heading", { name: titulo, exact: true })).toBeVisible();
    });
  }
});

test("demonstração abre sem sessão", async ({ page }) => {
  const resposta = await page.goto("/demonstracao");
  expect(resposta?.status()).toBe(200);
  await expect(page).toHaveURL("/demonstracao");
  await expect(page.getByRole("heading", { name: "Uma compra pública, do plano anual ao pagamento." })).toBeVisible();
});

test("fornecedor autenticado recebe 403 na consulta de riscos do contrato", async ({ page, browser, baseURL }) => {
  await entrar(page, "admin@exemplo.gov.br");
  const contrato = await abrirLista(page);
  const caminho = await contrato.getAttribute("href");
  expect(caminho).toMatch(/^\/contratos\/[0-9a-f-]{36}$/);
  const riscos = `/api${caminho}/riscos`;
  const statusRiscos = (p: Page) => p.evaluate(async (url) => {
    const resposta = await fetch(url, { redirect: "error" });
    return resposta.status;
  }, riscos);
  expect(await statusRiscos(page)).toBe(200);

  const fornecedor = await browser.newPage({ baseURL });
  try {
    await entrar(fornecedor, "gestor@fornecedor.com.br");
    await fornecedor.goto("/empresa/inicio");
    await expect(fornecedor.getByRole("heading", { name: "Painel da Empresa", exact: true })).toBeVisible();
    expect(await statusRiscos(fornecedor)).toBe(403);
    expect((await fornecedor.request.get("/api/pagamentos")).status()).toBe(403);
  } finally {
    await fornecedor.close();
  }
});

test("portal do órgão e portal fictício abrem sem sessão", async ({ page }) => {
  const portal = "/transparencia/municipio-exemplo";
  const resposta = await page.goto(portal);
  expect(resposta?.status()).toBe(200);
  expect(resposta?.headers()["cache-control"]).toContain("max-age=30");
  expect(resposta?.headers()["content-security-policy"]).toContain("frame-ancestors");
  await expect(page.getByRole("link", { name: "CicloGov · Portal de transparência" })).toBeVisible();

  await page.getByRole("link", { name: "Contratos", exact: true }).click();
  await expect(page).toHaveURL(`${portal}/contratos`);
  await expect(page.getByRole("cell", { name: NUMERO_CONTRATO, exact: true })).toBeVisible();
  await page.getByRole("searchbox").fill(NUMERO_CONTRATO);
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(page.getByRole("row")).toHaveCount(2);

  const csv = await page.request.get(`${portal}/contratos/exportar?q=${NUMERO_CONTRATO}`);
  expect(csv.status()).toBe(200);
  expect(csv.headers()["content-type"]).toMatch(/^text\/csv/);
  expect(csv.headers()["cache-control"]).toContain("max-age=30");
  expect(await csv.text()).toContain(NUMERO_CONTRATO);

  for (const secao of ["atas", "pagamentos"]) {
    expect((await page.goto(`${portal}/${secao}`))?.status()).toBe(200);
  }
  expect((await page.goto("/transparencia/municipio-inexistente/contratos"))?.status()).toBe(404);
  await page.goto("/demonstracao");
  await page.getByRole("link", { name: "Abrir portal de transparência fictício" }).click();
  await expect(page).toHaveURL("/transparencia/demonstracao");
  await expect(page.getByText("Demonstração com dados fictícios", { exact: true })).toBeVisible();
});
