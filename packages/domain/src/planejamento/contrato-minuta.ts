import { AVISO_REVISAO, PREENCHER, type Documento, type Pendencia, type SecaoDocumento } from "./tipos";

export interface DadosMinutaContrato {
  orgaoNome: string;
  numero: string;
  licitacaoNumero?: string | null;
  fornecedorNome: string;
  fornecedorCnpj: string;
  objeto: string;
  dataAssinatura: string;
  dataFim: string;
  valorGlobal: string;
  itens: readonly {
    descricao: string;
    unidadeMedida: string;
    quantidadeTotal: string;
    valorUnitario: string;
  }[];
  obrigacoes: readonly { descricao: string; prazoDias: number | null; dataLimite?: string | null }[];
  fiscalizacao?: { fiscalNome: string | null; portaria: string | null };
  tr?: Pick<Documento, "secoes"> | null;
}

export const TITULO_MINUTA_CONTRATO = "Minuta de Contrato";
const REFERENCIA = "[referência legal a conferir]";
const NUMERO = new Intl.NumberFormat("pt-BR");

// O banco fornece decimais com escala fixa. Preserva os centavos também para valores grandes.
function inteiroEmEscala(valor: string, casas: number): bigint {
  const [inteiro = "", fracao = ""] = valor.split(".");
  return BigInt(inteiro + fracao.padEnd(casas, "0"));
}

function moeda(centavos: bigint): string {
  const positivo = centavos < 0n ? -centavos : centavos;
  return `${centavos < 0n ? "-" : ""}R$ ${NUMERO.format(positivo / 100n)},${String(positivo % 100n).padStart(2, "0")}`;
}

function quantidadeFormatada(quantidade: string): string {
  const [inteiro = "", fracao = ""] = quantidade.split(".");
  const decimais = fracao.replace(/0+$/, "");
  const agrupado = NUMERO.format(BigInt(inteiro));
  return decimais ? `${agrupado},${decimais}` : agrupado;
}

function data(iso: string): string {
  return iso.split("-").reverse().join("/");
}

function semTravessao(texto: string): string {
  return texto.replace(/[^\S\r\n]*[\u2013\u2014][^\S\r\n]*/g, ", ");
}

function textoCadastrado(texto: string): string {
  // Texto cadastrado pelo órgão vai como está (só sem travessão); o sistema não cria nem reescreve citação legal.
  return semTravessao(texto.trim());
}

function celula(texto: string): string {
  return textoCadastrado(texto).replace(/[\r\n]+/g, " ").replace(/\|/g, "\\|");
}

export function gerarMinutaContrato(dados: DadosMinutaContrato): Documento {
  const pendencias: Pendencia[] = [];
  const secoes: SecaoDocumento[] = [];

  function secao(titulo: string, texto: string, faltas: Omit<Pendencia, "campo">[] = []) {
    const id = String(secoes.length + 1);
    pendencias.push(...faltas.map((falta) => ({ campo: `Contrato.${id}`, ...falta })));
    secoes.push({ id, titulo, texto, obrigatoria: true, pendente: faltas.length > 0 });
  }

  function clausula(titulo: string, campo: string) {
    secao(titulo, PREENCHER(`${campo} ${REFERENCIA}`), [
      { mensagem: `Preencher e conferir a cláusula "${titulo}".`, bloqueante: false },
    ]);
  }

  secao("Partes", [
    `- Contrato nº ${textoCadastrado(dados.numero)}`,
    ...(dados.licitacaoNumero ? [`- Licitação de origem: ${textoCadastrado(dados.licitacaoNumero)}`] : []),
    `- Contratante: ${textoCadastrado(dados.orgaoNome)}`,
    PREENCHER("representante da contratante"),
    `- Contratada: ${textoCadastrado(dados.fornecedorNome)}, CNPJ ${textoCadastrado(dados.fornecedorCnpj)}`,
    PREENCHER("representante da contratada"),
  ].join("\n"), [{ mensagem: "Identificar os representantes da contratante e da contratada.", bloqueante: false }]);

  const objeto = textoCadastrado(dados.objeto);
  secao("Objeto", dados.tr ? `${objeto}\n\nAs especificações constam do Termo de Referência (TR) anexo.` : objeto);

  const global = inteiroEmEscala(dados.valorGlobal, 2);
  let soma = 0n;
  const linhas = dados.itens.map((item) => {
    const unitario = inteiroEmEscala(item.valorUnitario, 2);
    const quantidade = inteiroEmEscala(item.quantidadeTotal, 4);
    // Arredonda cada total a centavos antes de somar, como na tabela exibida.
    const produto = quantidade * unitario;
    const total = (produto + (produto < 0n ? -5000n : 5000n)) / 10000n;
    soma += total;
    return `| ${celula(item.descricao)} | ${celula(item.unidadeMedida)} | ${quantidadeFormatada(item.quantidadeTotal)} | ${moeda(unitario)} | ${moeda(total)} |`;
  });
  const faltasValores: Omit<Pendencia, "campo">[] = [];
  if (!linhas.length) faltasValores.push({ mensagem: "Conferir os itens do contrato, pois o cadastro não contém itens.", bloqueante: false });
  if (soma !== global) {
    faltasValores.push({ mensagem: `A soma dos itens (${moeda(soma)}) diverge do valor global cadastrado (${moeda(global)}).`, bloqueante: true });
  }
  const tabela = linhas.length ? [
    "| Descrição | Unidade | Quantidade | Valor unitário | Valor total |",
    "| --- | --- | --- | --- | --- |",
    ...linhas,
    "",
    `Soma dos itens: ${moeda(soma)}.`,
  ] : [PREENCHER("itens contratados e respectivos valores")];
  secao("Itens e valores", [...tabela, "", `Valor global cadastrado: ${moeda(global)}.`].join("\n"), faltasValores);

  secao("Vigência", `Data de assinatura cadastrada: ${data(dados.dataAssinatura)}. Término da vigência: ${data(dados.dataFim)}.`);

  if (dados.obrigacoes.length) {
    const faltasObrigacoes: Omit<Pendencia, "campo">[] = [];
    const obrigacoes = dados.obrigacoes.map((obrigacao, indice) => {
      const linhas = [`- ${textoCadastrado(obrigacao.descricao)}`];
      if (obrigacao.dataLimite) linhas.push(`Data limite: ${data(obrigacao.dataLimite)}.`);
      if (obrigacao.prazoDias !== null) linhas.push(`Prazo: ${obrigacao.prazoDias} dia(s).`);
      else if (!obrigacao.dataLimite) {
        faltasObrigacoes.push({ mensagem: `Conferir o prazo da obrigação ${indice + 1}.`, bloqueante: false });
        linhas.push(PREENCHER("prazo da obrigação em dias"));
      }
      return linhas.join("\n");
    });
    secao("Obrigações", obrigacoes.join("\n"), faltasObrigacoes);
  } else {
    clausula("Obrigações", "Obrigações das partes e respectivos prazos");
  }

  const fiscal = textoCadastrado(dados.fiscalizacao?.fiscalNome ?? "");
  const portaria = textoCadastrado(dados.fiscalizacao?.portaria ?? "");
  if (fiscal || portaria) {
    secao("Fiscalização", [
      fiscal ? `Fiscal designado: ${fiscal}.` : PREENCHER(`fiscal designado ${REFERENCIA}`),
      portaria ? `Portaria: ${portaria}.` : PREENCHER(`portaria de designação ${REFERENCIA}`),
    ].join("\n"), fiscal && portaria ? [] : [{ mensagem: "Completar os dados da designação do fiscal.", bloqueante: false }]);
  } else {
    clausula("Fiscalização", "Portaria e fiscal designado");
  }

  const medicao = dados.tr?.secoes.find((s) => s.id === "g" && !s.pendente && !s.justificada)?.texto.trim();
  if (medicao) {
    secao("Medição e pagamento", `Conforme a alínea g do Termo de Referência anexo.\n\n${semTravessao(medicao)}`);
  } else {
    clausula("Medição e pagamento", "Critérios de medição e condições de pagamento");
  }

  clausula("Dotação orçamentária", "Classificação e dotação orçamentária");
  clausula("Garantia", "Exigência, condições e prazo da garantia, se aplicável");
  clausula("Sanções", "Infrações, sanções e procedimento de aplicação");
  clausula("Extinção", "Hipóteses, procedimentos e efeitos da extinção");
  clausula("Foro", "Foro competente");
  clausula("Disposições finais", "Demais condições aplicáveis ao contrato");

  return {
    titulo: TITULO_MINUTA_CONTRATO,
    secoes,
    pendencias,
    aviso: AVISO_REVISAO,
    assinaturas: ["Contratante: ____________________", "Contratada: ____________________", "Testemunha 1: ____________________", "Testemunha 2: ____________________"],
  };
}
