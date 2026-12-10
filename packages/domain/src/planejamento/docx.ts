import { Buffer } from "node:buffer";
import { strToU8, zipSync } from "fflate";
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

function conteudoSecao(secao: SecaoDocumento): string {
  const titulo = trecho(`${secao.id}. ${secao.titulo.replace(/\.$/, "")}.`, "<w:b/>");
  if (secao.pendente) {
    const campo = /^\[(?:A )?PREENCHER:\s*(.+)\]$/i.exec(secao.texto.trim())?.[1] ?? secao.titulo;
    const pendencia = trecho(` [A PREENCHER: ${campo}]`, '<w:b/><w:highlight w:val="yellow"/>');
    return paragrafo(titulo + pendencia);
  }

  const paragrafos: string[] = [];
  let atual = titulo;
  let primeiraLinha = true;
  let linhaDeListaAnterior = false;
  for (const linha of secao.texto.trim().split(/\r\n?|\n/)) {
    const linhaDeLista = linha.startsWith("- ");
    if (!primeiraLinha && (linhaDeLista || linhaDeListaAnterior)) {
      paragrafos.push(paragrafo(atual));
      atual = "";
    }
    if (primeiraLinha) atual += trecho(" ");
    else if (atual) atual += "<w:r><w:br/></w:r>";
    atual += trecho(linhaDeLista ? linha.slice(2) : linha);
    primeiraLinha = false;
    linhaDeListaAnterior = linhaDeLista;
  }
  return paragrafos.join("") + paragrafo(atual);
}

/** Gera um .docx ABNT a partir da minuta salva, sem preencher a assinatura. */
export function documentoParaDocx(documento: Documento): Buffer {
  const titulo = documento.titulo.startsWith("Termo de Referência")
    ? "MINUTA DE TERMO DE REFERÊNCIA"
    : "MINUTA DE ESTUDO TÉCNICO PRELIMINAR";
  const corpo = [
    paragrafo(trecho(titulo, "<w:b/>"), "center"),
    ...documento.secoes.map(conteudoSecao),
    paragrafo(trecho(AVISO_REVISAO, "<w:i/>")),
    paragrafo(trecho("Local e data: ____")),
    paragrafo(trecho("Responsável: ____")),
    paragrafo(trecho("Cargo/matrícula: ____")),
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
