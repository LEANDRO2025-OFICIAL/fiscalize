import { validarArquivo } from "@/lib/armazenamento";

export function prepararFotoDiario(nome: string, bytes: Buffer) {
  const formato = validarArquivo(nome, bytes, true);
  if (!formato.ok) return formato;
  const foto = formato.mime === "image/jpeg" ? limparJpeg(bytes)
    : formato.mime === "image/png" ? limparPng(bytes) : limparWebp(bytes);
  if (!foto) return { ok: false, erro: "A imagem está incompleta ou tem formato inválido." } as const;
  return { ...formato, bytes: foto };
}

// Preserva apenas segmentos de codificação. Exclui APPn (EXIF, XMP, ICC) e comentários,
// inclusive entre scans de um JPEG progressivo. A imagem mantém a orientação codificada nos pixels.
function limparJpeg(bytes: Buffer) {
  const partes = [bytes.subarray(0, 2)];
  let cursor = 2;
  let temScan = false;
  while (cursor < bytes.length) {
    if (bytes[cursor++] !== 0xff) return null;
    while (bytes[cursor] === 0xff) cursor++;
    const inicio = cursor - 1;
    const marcador = bytes[cursor++]!;
    if (marcador === 0xd9 && temScan) return Buffer.concat([...partes, bytes.subarray(inicio, cursor)]);
    if (cursor + 2 > bytes.length) return null;
    const tamanho = bytes.readUInt16BE(cursor);
    const fim = cursor + tamanho;
    if (tamanho < 2 || fim > bytes.length) return null;
    cursor = fim;
    if ((marcador >= 0xe0 && marcador <= 0xef) || marcador === 0xfe) continue;
    if (marcador < 0xc0 || marcador > 0xdf || (marcador >= 0xd0 && marcador <= 0xd9)) return null;
    partes.push(bytes.subarray(inicio, fim));
    if (marcador !== 0xda) continue;
    temScan = true;
    // No scan, FF00 é um byte de dados e FFD0 a FFD7 são marcadores de reinício.
    while (true) {
      cursor = bytes.indexOf(0xff, cursor);
      if (cursor < 0 || cursor + 1 >= bytes.length) return null;
      const proximo = bytes[cursor + 1]!;
      if (proximo === 0xff) { cursor++; continue; }
      if (proximo !== 0 && !(proximo >= 0xd0 && proximo <= 0xd7)) break;
      cursor += 2;
    }
    partes.push(bytes.subarray(fim, cursor));
  }
  return null;
}

const BLOCOS_PNG = new Set(["IHDR", "PLTE", "IDAT", "tRNS", "acTL", "fcTL", "fdAT"]);
const ASSINATURA_PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function limparPng(bytes: Buffer) {
  if (!bytes.subarray(0, 8).equals(ASSINATURA_PNG)) return null;
  const partes: Buffer[] = [ASSINATURA_PNG];
  let temDados = false;
  for (let cursor = 8; cursor + 12 <= bytes.length;) {
    const tamanho = bytes.readUInt32BE(cursor);
    const tipo = bytes.toString("latin1", cursor + 4, cursor + 8);
    const fim = cursor + 12 + tamanho;
    if (fim > bytes.length || (cursor === 8 && (tipo !== "IHDR" || tamanho !== 13))) return null;
    if (tipo === "IEND") return temDados && tamanho === 0
      ? Buffer.concat([...partes, bytes.subarray(cursor, fim)]) : null;
    if (tipo === "IDAT") temDados = true;
    if (BLOCOS_PNG.has(tipo)) partes.push(bytes.subarray(cursor, fim));
    cursor = fim;
  }
  return null;
}

function limparWebp(bytes: Buffer) {
  if (bytes.length < 12 || bytes.readUInt32LE(4) + 8 !== bytes.length) return null;
  const blocos = limparBlocosWebp(bytes.subarray(12));
  if (!blocos?.temImagem) return null;
  const cabecalho = Buffer.from(bytes.subarray(0, 12));
  cabecalho.writeUInt32LE(blocos.bytes.length + 4, 4);
  return Buffer.concat([cabecalho, blocos.bytes]);
}

function limparBlocosWebp(bytes: Buffer, quadro = false): { bytes: Buffer; temImagem: boolean } | null {
  const partes: Buffer[] = [];
  let temImagem = false;
  for (let cursor = 0; cursor < bytes.length;) {
    if (cursor + 8 > bytes.length) return null;
    const tipo = bytes.toString("latin1", cursor, cursor + 4);
    const tamanho = bytes.readUInt32LE(cursor + 4);
    const fim = cursor + 8 + tamanho;
    const proximo = fim + (tamanho % 2);
    if (proximo > bytes.length) return null;
    const cabecalho = Buffer.from(bytes.subarray(cursor, cursor + 8));
    const dados = bytes.subarray(cursor + 8, fim);
    if (tipo === "VP8 " || tipo === "VP8L" || tipo === "ALPH") {
      partes.push(cabecalho, dados);
      if (tamanho % 2) partes.push(Buffer.alloc(1));
      if (tipo !== "ALPH") temImagem = true;
    } else if (!quadro && tipo === "VP8X" && tamanho === 10) {
      const extensao = Buffer.from(dados);
      extensao[0] = extensao[0]! & 0x12; // Mantém somente as flags de transparência e animação.
      partes.push(cabecalho, extensao);
    } else if (!quadro && tipo === "ANIM" && tamanho === 6) {
      partes.push(cabecalho, dados);
    } else if (!quadro && tipo === "ANMF" && tamanho > 16) {
      const imagem = limparBlocosWebp(dados.subarray(16), true);
      if (!imagem?.temImagem) return null;
      cabecalho.writeUInt32LE(16 + imagem.bytes.length, 4);
      partes.push(cabecalho, dados.subarray(0, 16), imagem.bytes);
      temImagem = true;
    }
    cursor = proximo;
  }
  return { bytes: Buffer.concat(partes), temImagem };
}
