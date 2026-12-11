import { Buffer } from "node:buffer";
import { strToU8, zipSync } from "fflate";
import { TITULO_RELATORIO_GERENCIAL } from "../gestao/relatorio-gerencial";
import { TITULO_MINUTA_NOTIFICACAO } from "../fiscalizacao/notificacao";
import { TITULO_MINUTA_PORTARIA } from "../fiscalizacao/portaria";
import { TITULO_TERMO_DEFINITIVO, TITULO_TERMO_PROVISORIO } from "../fiscalizacao/recebimento-termo";
import { TITULO_RELATORIO_FISCALIZACAO } from "../fiscalizacao/relatorio";
import { TITULO_MINUTA_APOSTILA } from "../reajuste/apostila";
import { TITULO_MINUTA_CONTRATO } from "./contrato-minuta";
import { TITULO_MINUTA_EDITAL } from "./edital";
import { AVISO_REVISAO, type Documento, type SecaoDocumento } from "./tipos";

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const WORD = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACOTE = "http://schemas.openxmlformats.org/package/2006";
const MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml";

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

function textoXml(texto: string): string {
  return texto
    .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
    .replace(/\s*[—–]\s*/g, ", ")
    .replace(/\brascunho\b/gi, "minuta")
    .replace(/[&<>]/g, (caractere) => ESCAPES[caractere]!);
}

function trecho(texto: string, propriedades = ""): string {
  const estilo = propriedades ? `<w:rPr>${propriedades}</w:rPr>` : "";
  return `<w:r>${estilo}<w:t xml:space="preserve">${textoXml(texto)}</w:t></w:r>`;
}

function paragrafo(trechos: string, alinhamento?: "center" | "right"): string {
  const propriedades = alinhamento ? `<w:pPr><w:ind w:firstLine="0"/><w:jc w:val="${alinhamento}"/></w:pPr>` : "";
  return `<w:p>${propriedades}${trechos}</w:p>`;
}

const CAMPO_PENDENTE = /^\[(?:A )?PREENCHER:\s*(.+)\]$/i;

function destaquePendencia(campo: string): string {
  return trecho(` [A PREENCHER: ${campo}]`, '<w:b/><w:highlight w:val="yellow"/>');
}

function conteudoSecao(secao: SecaoDocumento, preservarTextoPendente: boolean): string {
  const titulo = trecho(`${secao.id}. ${secao.titulo.replace(/\.$/, "")}.`, "<w:b/>");
  const texto = secao.texto.trim();
  const campo = CAMPO_PENDENTE.exec(texto)?.[1];
  if (secao.pendente && (!preservarTextoPendente || campo)) {
    return paragrafo(titulo + destaquePendencia(campo ?? secao.titulo));
  }

  const paragrafos: string[] = [];
  let atual = titulo;
  let primeiraLinha = true;
  let linhaDeListaAnterior = false;
  for (const linha of texto.split(/\r\n?|\n/)) {
    const linhaDeLista = linha.startsWith("- ");
    if (!primeiraLinha && (linhaDeLista || linhaDeListaAnterior)) {
      paragrafos.push(paragrafo(atual));
      atual = "";
    }
    if (primeiraLinha) atual += trecho(" ");
    else if (atual) atual += "<w:r><w:br/></w:r>";
    const campoEmLinha = preservarTextoPendente && secao.pendente ? CAMPO_PENDENTE.exec(linha)?.[1] : undefined;
    const emNegrito = /^\*\*(.+)\*\*$/.exec(linha)?.[1];
    atual += campoEmLinha ? destaquePendencia(campoEmLinha)
      : emNegrito ? trecho(emNegrito, "<w:b/>")
      : trecho(linhaDeLista ? linha.slice(2) : linha);
    primeiraLinha = false;
    linhaDeListaAnterior = linhaDeLista;
  }
  return paragrafos.join("") + paragrafo(atual);
}

/** Gera um .docx ABNT a partir da minuta salva, sem preencher a assinatura. */
export function documentoParaDocx(documento: Documento): Buffer {
  const edital = documento.titulo === TITULO_MINUTA_EDITAL;
  const notificacao = documento.titulo === TITULO_MINUTA_NOTIFICACAO;
  const portaria = documento.titulo === TITULO_MINUTA_PORTARIA;
  const termoProvisorio = documento.titulo === TITULO_TERMO_PROVISORIO;
  const termoDefinitivo = documento.titulo === TITULO_TERMO_DEFINITIVO;
  const termo = termoProvisorio || termoDefinitivo;
  const gerencial = documento.titulo === TITULO_RELATORIO_GERENCIAL;
  const relatorio = documento.titulo === TITULO_RELATORIO_FISCALIZACAO || gerencial || notificacao || portaria || termo;
  const contrato = documento.titulo === TITULO_MINUTA_CONTRATO;
  const apostila = documento.titulo === TITULO_MINUTA_APOSTILA;
  const titulo = apostila ? TITULO_MINUTA_APOSTILA.toLocaleUpperCase("pt-BR")
    : termoProvisorio ? "MINUTA DE TERMO DE RECEBIMENTO PROVISÓRIO"
    : termoDefinitivo ? "MINUTA DE TERMO DE RECEBIMENTO DEFINITIVO"
    : notificacao ? "MINUTA DE NOTIFICAÇÃO AO CONTRATADO"
    : portaria ? "MINUTA DE PORTARIA DE DESIGNAÇÃO DE GESTOR E FISCAIS DO CONTRATO"
    : gerencial ? "MINUTA DE RELATÓRIO GERENCIAL MENSAL"
    : relatorio ? "MINUTA DE RELATÓRIO DE FISCALIZAÇÃO"
    : contrato ? "MINUTA DE CONTRATO"
    : edital ? "MINUTA DE EDITAL"
    : documento.titulo.includes("Termo de Referência") ? "MINUTA DE TERMO DE REFERÊNCIA"
      : "MINUTA DE ESTUDO TÉCNICO PRELIMINAR";
  const pendencias = contrato ? documento.pendencias : edital ? documento.pendencias.filter((p) => p.bloqueante) : [];
  const assinaturas = documento.assinaturas?.length
    ? [paragrafo(trecho("Assinaturas", "<w:b/>")), ...documento.assinaturas.map((linha) => paragrafo(trecho(linha)))]
    : ["Local e data: ____", "Responsável: ____", "Cargo/matrícula: ____"].map((linha) => paragrafo(trecho(linha)));
  const corpo = [
    paragrafo(trecho(titulo, "<w:b/>"), "center"),
    // Relatórios e apostilas trazem o aviso no topo.
    ...(relatorio || apostila ? [paragrafo(trecho(documento.aviso, "<w:i/>"))] : []),
    ...documento.secoes.map((secao) => conteudoSecao(secao, edital || contrato || notificacao || portaria || termo || apostila)),
    ...pendencias.map((p) => paragrafo(trecho(`${p.bloqueante ? "[BLOQUEANTE] " : ""}${p.mensagem}`, p.bloqueante ? "<w:b/>" : ""))),
    ...(!relatorio && !apostila ? [paragrafo(trecho(AVISO_REVISAO, "<w:i/>")), ...assinaturas] : []),
  ].join("");

  // Medidas da página e do parágrafo em twips (1/20 de ponto); fonte em meios pontos.
  const arquivos = {
    "[Content_Types].xml": `<Types xmlns="${PACOTE}/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/word/document.xml" ContentType="${MIME}.document.main+xml"/>
      <Override PartName="/word/styles.xml" ContentType="${MIME}.styles+xml"/>
      <Override PartName="/word/header1.xml" ContentType="${MIME}.header+xml"/>
      <Override PartName="/word/footer1.xml" ContentType="${MIME}.footer+xml"/>
    </Types>`,
    "_rels/.rels": `<Relationships xmlns="${PACOTE}/relationships">
      <Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/>
    </Relationships>`,
    "word/document.xml": `<w:document xmlns:w="${WORD}" xmlns:r="${REL}"><w:body>${corpo}
      <w:sectPr>
        <w:headerReference w:type="default" r:id="rId2"/>
        <w:footerReference w:type="default" r:id="rId3"/>
        <w:pgSz w:w="11906" w:h="16838"/>
        <w:pgMar w:top="1701" w:right="1134" w:bottom="1134" w:left="1701" w:header="709" w:footer="709" w:gutter="0"/>
      </w:sectPr>
    </w:body></w:document>`,
    "word/_rels/document.xml.rels": `<Relationships xmlns="${PACOTE}/relationships">
      <Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/>
      <Relationship Id="rId2" Type="${REL}/header" Target="header1.xml"/>
      <Relationship Id="rId3" Type="${REL}/footer" Target="footer1.xml"/>
    </Relationships>`,
    "word/styles.xml": `<w:styles xmlns:w="${WORD}"><w:docDefaults>
      <w:rPrDefault><w:rPr>
        <w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/>
        <w:sz w:val="24"/><w:szCs w:val="24"/>
        <w:lang w:val="pt-BR"/>
      </w:rPr></w:rPrDefault>
      <w:pPrDefault><w:pPr>
        <w:spacing w:before="0" w:after="0" w:line="360" w:lineRule="auto"/>
        <w:ind w:firstLine="709"/><w:jc w:val="both"/>
      </w:pPr></w:pPrDefault>
    </w:docDefaults></w:styles>`,
    "word/header1.xml": `<w:hdr xmlns:w="${WORD}">${paragrafo(trecho("MINUTA"), "center")}</w:hdr>`,
    "word/footer1.xml": `<w:ftr xmlns:w="${WORD}">${paragrafo(`<w:fldSimple w:instr="PAGE">${trecho("1")}</w:fldSimple>`, "right")}</w:ftr>`,
  };
  const partes = Object.fromEntries(Object.entries(arquivos).map(([caminho, xml]) => [caminho, strToU8(XML + xml)]));
  return Buffer.from(zipSync(partes, { mtime: new Date(2000, 0, 1) }));
}
