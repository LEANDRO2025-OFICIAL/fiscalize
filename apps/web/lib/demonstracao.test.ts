import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { AVISO_DEMONSTRACAO, montarDemonstracao } from "./demonstracao";

const demo = montarDemonstracao();
const tudo = JSON.stringify(demo);

describe("demonstração pública", () => {
  it("roda os motores sem erro e produz as 5 etapas do ciclo e os 6 módulos de gestão, na ordem", () => {
    expect(demo.etapas.map((e) => e.id)).toEqual([
      "planejamento", "fase-preparatoria", "contratacao", "fiscalizacao", "transparencia-e-controle",
      "aditivos", "prorrogacao", "sancoes", "agenda-e-alertas", "concentracao-fornecedores", "minutas",
    ]);
    expect(demo.etapas.map((e) => e.ordem)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(demo.etapas.map((e) => e.bloco)).toEqual([...Array(5).fill("ciclo"), ...Array(6).fill("gestao")]);
    for (const e of demo.etapas) {
      expect(e.servidor.length, e.id).toBeGreaterThan(0);
      expect(e.destaques.length, e.id).toBeGreaterThan(0);
      expect(e.tabelas.length, e.id).toBeGreaterThan(0);
      expect(e.motores.length, e.id).toBeGreaterThan(0);
      expect(e.fundamento.length, e.id).toBeGreaterThan(0);
      for (const t of e.tabelas) {
        expect(t.linhas.length, t.titulo).toBeGreaterThan(0);
        for (const l of t.linhas) expect(l.length, t.titulo).toBe(t.colunas.length);
      }
    }
  });

  it("é determinística: duas montagens dão o mesmo resultado", () => {
    expect(JSON.stringify(montarDemonstracao())).toBe(tudo);
  });

  it("traz as saídas dos motores para o caso", () => {
    const valores = (id: string) => demo.etapas.find((e) => e.id === id)!.destaques.map((d) => d.valor.replace(/ /g, " "));
    expect(valores("fase-preparatoria")).toContain("R$ 3.800,00"); // mediana após excluir a cotação vencida e o outlier
    expect(valores("contratacao")).toContain("R$ 264.600,00");
    expect(valores("fiscalizacao")).toEqual(expect.arrayContaining(["R$ 133.820,00", "R$ 1.520,00", "R$ 132.300,00"])); // bruto, glosa, líquido
    const conferencias = demo.etapas.flatMap((e) => e.tabelas).filter((t) => t.titulo === "Conferências automáticas").flatMap((t) => t.linhas.map((l) => l[1]!.texto));
    expect(conferencias.filter((t) => t.startsWith("Recusad"))).toHaveLength(4);
  });

  it("encadeia a trilha por hash e detecta adulteração", () => {
    const { eventos, integra, adulteracao } = demo.trilha;
    expect(eventos.length).toBeGreaterThanOrEqual(5);
    expect(integra).toBe(true);
    expect(eventos[0]!.hashAnterior).toBeNull();
    eventos.forEach((e, i) => {
      expect(e.sequencia).toBe(i + 1);
      expect(e.hash).toMatch(/^[0-9a-f]{64}$/);
      if (i > 0) expect(e.hashAnterior).toBe(eventos[i - 1]!.hash);
    });
    expect(new Set(eventos.map((e) => e.hash)).size).toBe(eventos.length);
    expect(new Set(demo.etapas.map((e) => e.titulo))).toEqual(new Set(eventos.map((e) => e.etapa)));
    expect(adulteracao.detectada).toBe(true);
    expect(adulteracao.falhaEm).toBe(adulteracao.sequenciaAlterada);
  });

  it("mostra o aviso de dados fictícios e só cita artigos conferidos", () => {
    expect(demo.aviso).toBe(AVISO_DEMONSTRACAO);
    const artigos = [...tudo.matchAll(/arts?\.\s*(\d+)/gi)].map((m) => m[1]);
    expect(artigos.length).toBeGreaterThan(0);
    for (const a of artigos) expect(["6", "12", "18", "23", "107", "125", "156", "157"]).toContain(a);
    expect(tudo).not.toMatch(/ac[óo]rd[ãa]o/i);
    expect(tudo).not.toMatch(/(?<![\d.])80\.000|80 mil/);
    expect(tudo).not.toMatch(/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/); // nenhum identificador com formato de CNPJ
    expect(tudo).not.toMatch(/TCE|TCU|CGU/);
  });
});

describe("módulos de gestão", () => {
  const etapa = (id: string) => demo.etapas.find((e) => e.id === id)!;
  const destaque = (id: string, rotulo: string) => etapa(id).destaques.find((d) => d.rotulo === rotulo)!;
  const nbsp = (t: string) => t.replace(/\u00a0/g, " ");
  const celulas = (id: string) => etapa(id).tabelas.flatMap((t) => t.linhas.flat().map((x) => nbsp(x.texto)));

  it("aditivos: o segundo aditivo leva a 27% e emite o alerta de limite excedido", () => {
    const e = etapa("aditivos");
    expect(nbsp(destaque("aditivos", "Acréscimos acumulados").valor)).toBe("R$ 71.442,00");
    expect(destaque("aditivos", "Percentual sobre o valor inicial").valor).toBe("27%");
    expect(destaque("aditivos", "Situação").valor).toBe("Limite excedido");
    expect(e.alertas).toHaveLength(1);
    expect(e.alertas[0]).toContain("27%");
    expect(e.alertas[0]).toContain("limite de 25%");
    expect(celulas("aditivos")).toContain("Atenção: próximo do limite"); // 20% antes do segundo aditivo
    expect(celulas("aditivos")).toContain("Dentro do limite"); // 27% se fosse reforma (limite de 50%)
    expect(e.fundamento.join(" ")).toMatch(/art\. 125/);
  });

  it("prorrogação: o pedido passa do limite decenal e o fornecimento não contínuo recebe aviso", () => {
    const e = etapa("prorrogacao");
    expect(destaque("prorrogacao", "Último dia da vigência decenal").valor).toBe("31/07/2027");
    expect(destaque("prorrogacao", "Pedido de prorrogação por 12 meses").valor).toBe("Excede o limite");
    expect(destaque("prorrogacao", "Janela para decidir").valor).toBe("Planejar");
    expect(celulas("prorrogacao")).toContain("Dentro de 10 anos");
    expect(e.alertas).toHaveLength(2);
    expect(e.alertas.join(" ")).toContain("Prorrogação do art. 107 só para serviços e fornecimentos contínuos");
    expect(e.tabelas[1]!.linhas).toHaveLength(4); // requisitos vindos do motor
    expect(e.fundamento.join(" ")).toMatch(/art\. 107/);
  });

  it("sanção: multa fora da faixa e defesa de 15 dias úteis com um feriado fictício", () => {
    const e = etapa("sancoes");
    expect(destaque("sancoes", "Conferência da faixa").valor).toBe("Fora da faixa");
    expect(e.alertas.join(" ")).toContain("Multa acima de 30% do valor do contrato (art. 156, §3º");
    expect(e.alertas.join(" ")).toContain("excede o prazo máximo de 3 anos");
    expect(destaque("sancoes", "Sem o feriado cadastrado").valor).toBe("31/05/2027");
    expect(destaque("sancoes", "Fim do prazo de defesa").valor).toBe("01/06/2027"); // feriado de 20/05/2027 empurra um dia útil
    expect(celulas("sancoes")).toContain("Dentro da faixa");
    expect(e.fundamento.join(" ")).toMatch(/art\. 156, §§3º a 6º/);
    expect(e.fundamento.join(" ")).toMatch(/art\. 157/);
  });

  it("agenda: prazos de seis origens consolidados por situação, todos com data fixa", () => {
    const e = etapa("agenda-e-alertas");
    const linhas = e.tabelas[0]!.linhas;
    expect(destaque("agenda-e-alertas", "Prazos consolidados").valor).toBe(String(linhas.length));
    const datas = linhas.map((l) => l[2]!.texto.split("/").reverse().join("-"));
    expect([...datas].sort()).toEqual(datas); // ordenada por data
    const situacoes = new Set(linhas.map((l) => l[4]!.texto));
    for (const s of ["Vencido", "Em até 7 dias", "Em até 30 dias", "Mais de 30 dias"]) expect(situacoes.has(s), s).toBe(true);
    expect(new Set(linhas.map((l) => l[1]!.texto))).toEqual(new Set(["Contrato", "Obrigação", "Determinação", "Plano anual", "Ocorrência", "Penalidade"]));
    expect(e.alertas.length).toBe(linhas.filter((l) => l[4]!.texto === "Vencido").length);
    expect(destaque("agenda-e-alertas", "Arquivo de calendário").valor).toBe(`${linhas.length} eventos`);
    // o prazo da penalidade é o mesmo que o motor de sanções calculou
    expect(linhas.find((l) => l[1]!.texto === "Penalidade")![2]!.texto).toBe("01/06/2027");
  });

  it("fornecedores: HHI e participações saem do motor e fecham 100%", () => {
    const e = etapa("concentracao-fornecedores");
    const linhas = e.tabelas[0]!.linhas;
    const partes = linhas.map((l) => Number(l[3]!.texto.replace("%", "").replace(",", ".")));
    expect(Math.abs(partes.reduce((s, p) => s + p, 0) - 100)).toBeLessThan(0.5); // a tela arredonda para 1 casa
    const hhi = partes.reduce((s, p) => s + p * p, 0);
    expect(Math.abs(Number(destaque("concentracao-fornecedores", "Índice HHI").valor.replace(/\./g, "").replace(",", ".")) - hhi)).toBeLessThan(20);
    expect(destaque("concentracao-fornecedores", "Índice HHI").detalhe).toContain("alta");
    expect(e.alertas[0]).toContain("concentração não indica irregularidade por si só");
    expect(linhas.filter((l) => l[7]!.texto === "Concentração").length).toBe(2);
  });

  it("minutas: todas são minuta, com assinatura em branco e sem nome de assinante", () => {
    const e = etapa("minutas");
    const linhas = e.tabelas[0]!.linhas;
    expect(linhas).toHaveLength(9);
    for (const l of linhas) expect(l[0]!.texto, l[0]!.texto).toMatch(/^Minuta de /);
    expect(destaque("minutas", "Todas como minuta").valor).toBe("Sim");
    const comAssinatura = linhas.filter((l) => /em branco/.test(l[4]!.texto));
    expect(comAssinatura.length).toBeGreaterThanOrEqual(6);
    for (const l of linhas) expect(l[4]!.texto).toMatch(/em branco|assina fora do sistema/);
    expect(e.alertas[0]).toContain("Requer revisão humana");
    expect(tudo).not.toMatch(/assinado por|assinado digitalmente/i);
  });

  it("a trilha registra um evento para cada etapa nova", () => {
    for (const id of ["aditivos", "prorrogacao", "sancoes", "agenda-e-alertas", "concentracao-fornecedores", "minutas"]) {
      expect(demo.trilha.eventos.some((ev) => ev.etapa === etapa(id).titulo), id).toBe(true);
    }
    expect(demo.trilha.integra).toBe(true);
  });
});

describe("cartões de gestão do contrato fictício de obra", () => {
  const { cartoes, dataBase } = demo.gestaoContrato;
  const cartao = (id: string) => cartoes.find((c) => c.id === id)!;
  const exemplo = (id: string) => cartao(id).exemplo.replace(/\u00a0/g, " ");

  it("apresenta os oito módulos em 10/05/2027", () => {
    expect(dataBase).toBe("2027-05-10");
    expect(cartoes.map(({ id }) => id)).toEqual([
      "equipe-portaria", "garantia-contratual", "imr", "matriz-riscos", "cronograma",
      "checklist-encerramento", "desempenho-fornecedor", "diario-obra",
    ]);
    for (const c of cartoes) {
      expect(c.resumo).not.toBe("");
      expect(c.exemplo).not.toBe("");
    }
    expect(JSON.stringify(demo.gestaoContrato)).not.toMatch(/[–—]|00000000000000/);
  });

  it("mostra a minuta preenchida, o alerta da garantia e a glosa sugerida", () => {
    expect(exemplo("equipe-portaria")).toBe("12 seções geradas na minuta");
    expect(cartao("equipe-portaria").visual).toMatchObject({
      tipo: "portaria", trecho: expect.stringContaining("fiscal técnico Fiscal Técnico Exemplo"),
    });
    expect(exemplo("garantia-contratual")).toBe("Vencimento em 15 dias (25/05/2027). Alerta de vencimento");
    expect(cartao("garantia-contratual").detalhe).toContain("5% do valor do contrato");
    expect(exemplo("imr")).toBe("R$ 1.500,00 de glosa sugerida");
    expect(cartao("imr").detalhe).toContain("85%");
  });

  it("mostra as 25 células da matriz e alimenta a curva com medições aprovadas", () => {
    const matriz = cartao("matriz-riscos").visual;
    expect(matriz?.tipo).toBe("matriz");
    if (matriz?.tipo !== "matriz") throw new Error("Matriz ausente");
    expect(matriz.linhas.map((linha) => linha.length)).toEqual([5, 5, 5, 5, 5]);
    expect(matriz.linhas[1]?.[4]).toMatchObject({ probabilidade: 4, impacto: 5, nivel: "critico", quantidade: 1 });
    const curva = cartao("cronograma").visual;
    expect(curva?.tipo).toBe("curva");
    if (curva?.tipo !== "curva") throw new Error("Curva S ausente");
    expect(curva.competenciaAtual).toBe("2027-05");
    expect(curva.pontos.map((p) => [p.valorPrevistoAcumulado, p.valorRealizadoAcumulado])).toEqual([
      [10000, 9000], [40000, 33000], [85000, 51000], [100000, 51000],
    ]);
    expect(exemplo("cronograma")).toContain("R$ 51.000,00 realizados de R$ 85.000,00 previstos");
  });

  it("resume o encerramento, o histórico do fornecedor e só os registros do mês do diário", () => {
    expect(exemplo("checklist-encerramento")).toBe("4 de 8 itens pendentes");
    expect(cartao("checklist-encerramento").detalhe).toContain("recebimento definitivo, medições, ocorrências, garantia contratual");
    expect(exemplo("desempenho-fornecedor")).toBe("2 contratos, 85% de IMR e R$ 600,00 em glosas registradas");
    expect(exemplo("diario-obra")).toBe("Maio: 4 dias registrados, 1 dia impraticável");
    expect(cartao("diario-obra").detalhe).toContain("Efetivo médio de 6 pessoas");
  });
});

describe("superfície pública", () => {
  const app = join(dirname(fileURLToPath(import.meta.url)), "..", "app");

  it("limita o proxy à transparência e mantém a guarda nos layouts autenticados", () => {
    expect(existsSync(join(app, "..", "middleware.ts"))).toBe(false);
    expect(readFileSync(join(app, "..", "proxy.ts"), "utf8")).toMatch(/matcher: "\/transparencia\/:path\*"/);
    for (const grupo of ["(orgao)", "empresa"]) expect(existsSync(join(app, grupo, "layout.tsx")), grupo).toBe(true);
  });

  it("fora dos grupos autenticados só existem a raiz, login, demonstração e transparência", () => {
    const publicas = readdirSync(app, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !["(orgao)", "empresa", "api"].includes(d.name))
      .map((d) => d.name)
      .sort();
    expect(publicas).toEqual(["demonstracao", "login", "transparencia"]);
    expect(readdirSync(join(app, "demonstracao"))).toEqual(["page.tsx"]);
  });
});

it("exibe duas atas fictícias com consumo e vigência calculados", () => {
  const { atasRegistro } = montarDemonstracao();
  expect(atasRegistro).toHaveLength(2);
  expect(atasRegistro[0]?.situacao).toBe("cancelada");
  expect(atasRegistro[1]?.prorrogadaAte).toBe("2027-06-09");
  expect(atasRegistro[0]?.indicadores).toMatchObject({ consumoPercentual: 45, valorSaldoCentavos: "137500" });
  expect(atasRegistro[1]?.vigencia).toMatchObject({ situacao: "a_vencer", diasRestantes: 30 });
});

it("mostra a primeira nota fictícia da fila e seu alerta", () => {
  const { pagamentos } = montarDemonstracao();
  expect(pagamentos.exemplo).toContain("NF-101 é a primeira de 2");
  expect(pagamentos.detalhe).toContain("mais de 30 dias sem pagamento");
});
