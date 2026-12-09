import { describe, expect, it } from "vitest";
import { planejamento } from "@contratacao/domain";
import {
  CAMPOS_ETP, CAMPOS_TR, dfdDoProcesso, documentoSalvo, estadoDoProcesso, insumosPreenchidos,
  montarItensDfd, nomeArquivoMarkdown, numeroDecimal, MAX_ITENS_DFD,
} from "./fase-preparatoria";

// Dados fictícios: Prefeitura Exemplo.
const linha = (o: Partial<Record<"descricao" | "quantidade" | "unidade" | "valor", string>> = {}) =>
  ({ descricao: "", quantidade: "", unidade: "", valor: "", ...o });

describe("numeroDecimal", () => {
  it("aceita notação brasileira e com ponto", () => {
    expect(numeroDecimal("1.234,56", 2)).toBe(1234.56);
    expect(numeroDecimal("1234.56", 2)).toBe(1234.56);
    expect(numeroDecimal(" 10 ", 2)).toBe(10);
  });

  it("recusa negativo, texto, notação científica e casas a mais", () => {
    for (const texto of ["-1", "abc", "1e5", "1,234", "", "1,2,3", "Infinity"]) expect(numeroDecimal(texto, 2)).toBeNull();
    expect(numeroDecimal("1,5", 0)).toBeNull();
  });
});

describe("montarItensDfd", () => {
  it("ignora linhas vazias e converte os números", () => {
    expect(montarItensDfd([
      linha({ descricao: " Conjunto aluno ", quantidade: "200", unidade: "conjunto", valor: "410,50" }),
      linha(),
      linha({ descricao: "Armário", quantidade: "12,5", unidade: "un" }),
    ])).toEqual({ itens: [
      { descricao: "Conjunto aluno", quantidade: 200, unidade: "conjunto", valorUnitarioEstimado: 410.5 },
      { descricao: "Armário", quantidade: 12.5, unidade: "un" },
    ] });
  });

  it("recusa número inválido indicando o item", () => {
    expect(montarItensDfd([linha({ descricao: "Armário", quantidade: "doze", unidade: "un" })])).toEqual({ erro: "Quantidade inválida no item 1." });
    expect(montarItensDfd([linha(), linha({ descricao: "Armário", quantidade: "1", unidade: "un", valor: "-3" })])).toEqual({ erro: "Valor unitário inválido no item 2." });
  });

  it("linha incompleta é mantida para validarDfd apontar a pendência com fundamento", () => {
    const r = montarItensDfd([linha({ descricao: "Armário" })]);
    if ("erro" in r) throw new Error(r.erro);
    const pendencias = planejamento.validarDfd({
      id: "p", itemPcaId: "i", unidadeRequisitante: "Secretaria Exemplo", responsavel: "Responsável Exemplo",
      descricaoNecessidade: "Necessidade", justificativa: "Justificativa", itens: r.itens,
      dataPrevista: "2027-03-01", prioridade: "media", vinculadoPca: true,
    }).filter((p) => p.bloqueante);
    expect(pendencias.map((p) => p.campo)).toEqual(["itens[0].quantidade", "itens[0].unidade"]);
  });

  it("limita a quantidade de itens", () => {
    const muitas = Array.from({ length: MAX_ITENS_DFD + 1 }, () => linha({ descricao: "Item", quantidade: "1", unidade: "un" }));
    expect("erro" in montarItensDfd(muitas)).toBe(true);
  });
});

describe("insumos dos documentos", () => {
  it("descarta campos vazios para o motor herdar o conteúdo ou apontar a pendência", () => {
    expect(insumosPreenchidos({ requisitos: " Norma técnica ", solucao: "  ", viabilidade: "" })).toEqual({ requisitos: "Norma técnica" });
  });

  it("os campos do formulário são exatamente os insumos textuais dos motores", () => {
    const etp: (keyof planejamento.InsumosEtp)[] = CAMPOS_ETP.map((c) => c.nome);
    const tr: (keyof planejamento.InsumosTr)[] = CAMPOS_TR.map((c) => c.nome);
    expect(new Set(etp).size).toBe(10);
    expect(new Set(tr).size).toBe(10);
  });

  it("os campos marcados como obrigatórios bastam para concluir ETP e TR", () => {
    const dfd: planejamento.Dfd = {
      id: "p", itemPcaId: "i", unidadeRequisitante: "Secretaria Exemplo", responsavel: "Responsável Exemplo",
      descricaoNecessidade: "Necessidade", justificativa: "Justificativa",
      itens: [{ descricao: "Item", quantidade: 1, unidade: "un" }], dataPrevista: "2027-03-01", prioridade: "media", vinculadoPca: true,
    };
    const precos = planejamento.analisarPrecos(
      [400, 410, 420].map((valor) => ({ fonte: `Fonte Exemplo ${valor}`, tipo: "painel_precos" as const, valor, data: "2026-11-01" })),
      { hoje: "2026-12-09" },
    );
    const preencher = (campos: readonly { nome: string; obrigatorio?: boolean }[]) =>
      Object.fromEntries(campos.filter((c) => c.obrigatorio).map((c) => [c.nome, "Texto de exemplo."]));
    const etp = planejamento.gerarEtp(dfd, { ...preencher(CAMPOS_ETP), precos });
    expect(planejamento.statusDocumento(etp)).toBe("concluido");
    // Solução e requisitos vêm do ETP quando preenchidos lá; sem eles, o TR precisa recebê-los.
    const tr = planejamento.gerarTr(etp, { ...preencher(CAMPOS_TR), precos });
    expect(tr.pendencias.filter((p) => p.bloqueante).map((p) => p.campo)).toEqual(["TR.c", "TR.d"]);
    const completo = planejamento.gerarTr(etp, { ...preencher(CAMPOS_TR), solucao: "Solução.", requisitos: "Requisitos.", precos });
    expect(planejamento.statusDocumento(completo)).toBe("concluido");
  });
});

describe("estado do processo", () => {
  const processo = {
    id: "00000000-0000-4000-8000-000000000001", itemPlanoId: "00000000-0000-4000-8000-000000000002",
    dfd: null, dfdSalvoEm: null, analisePrecos: null, analiseEm: null,
  };
  const dfd = {
    unidadeRequisitante: "Secretaria Exemplo", responsavel: "Responsável Exemplo", descricaoNecessidade: "Necessidade",
    justificativa: "Justificativa", itens: [{ descricao: "Item", quantidade: 1, unidade: "un" }],
    dataPrevista: "2027-03-01", prioridade: "media" as const,
  };

  it("o DFD sempre aponta para o item do PCA que originou o processo", () => {
    expect(dfdDoProcesso(processo)).toBeNull();
    expect(dfdDoProcesso({ ...processo, dfd })).toMatchObject({ id: processo.id, itemPcaId: processo.itemPlanoId, vinculadoPca: true });
  });

  it("converte os registros salvos no estado usado pelas regras", () => {
    const salvo = {
      id: "d", orgaoId: "o", processoId: processo.id, tipo: "etp" as const, versao: 2, titulo: "ETP", aviso: "Requer revisão humana.",
      secoes: [], pendencias: [], insumos: {}, status: "concluido" as const, geradoPorId: "u", geradoEm: new Date(3000),
    };
    const estado = estadoDoProcesso({ ...processo, dfd, dfdSalvoEm: new Date(1000) }, 0, [salvo]);
    expect(estado).toMatchObject({ dfdSalvoEm: 1000, cotacoes: 0, analise: null, analiseEm: null, tr: null });
    expect(estado.etp).toEqual({ status: "concluido", secoes: [], pendencias: [], geradoEm: 3000 });
    expect(documentoSalvo(salvo)).toEqual({ titulo: "ETP", secoes: [], pendencias: [], aviso: "Requer revisão humana." });
    expect(planejamento.andamentoProcesso(estado).map((e) => e.situacao)).toEqual(["concluida", "nao_iniciada", "concluida", "nao_iniciada"]);
  });
});

describe("nomeArquivoMarkdown", () => {
  it("gera nome ASCII sem caracteres de cabeçalho", () => {
    expect(nomeArquivoMarkdown("etp", 'Aquisição de "mobiliário"\r\nescolar / 2027')).toBe("etp-aquisicao-de-mobiliario-escolar-2027.md");
    expect(nomeArquivoMarkdown("tr", "???")).toBe("tr-processo.md");
    expect(nomeArquivoMarkdown("tr", "a".repeat(200))).toHaveLength(3 + 60 + 3);
  });
});
