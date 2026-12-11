import { describe, expect, it } from "vitest";
import { prepararFotoDiario } from "./foto-diario";

const JPEG = Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wgARCAACAAIDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAVAQEBAAAAAAAAAAAAAAAAAAAFBv/aAAwDAQACEAMQAAABigy4/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABBQJ//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPwF//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPwF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAGPwJ//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPyF//9oADAMBAAIAAwAAABAH/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPxB//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPxB//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxB//9k=", "base64");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==", "base64");
const WEBP = Buffer.from("UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoCAAIAAUAmJaACdLoB+AADsAD+8ut//NgVzXPv9//S4P0uD9Lg/9KQAAA=", "base64");

describe("metadados das fotos do diário", () => {
  const exif = Buffer.from("Exif\0\0 GPS fictício");

  it("remove APP1 de JPEG progressivo e preserva os scans", () => {
    const segmento = Buffer.alloc(4);
    segmento.writeUInt16BE(0xffe1);
    segmento.writeUInt16BE(exif.length + 2, 2);
    const comExif = Buffer.concat([JPEG.subarray(0, 2), segmento, exif, JPEG.subarray(2)]);
    // O APP0/JFIF também é removido.
    const semMetadados = Buffer.concat([JPEG.subarray(0, 2), JPEG.subarray(2 + 2 + JPEG.readUInt16BE(4))]);
    expect(prepararFotoDiario("obra.jpeg", comExif)).toMatchObject({ ok: true, bytes: semMetadados });
  });

  it("remove eXIf do PNG", () => {
    const bloco = Buffer.alloc(exif.length + 12);
    bloco.writeUInt32BE(exif.length);
    bloco.write("eXIf", 4);
    exif.copy(bloco, 8);
    const comExif = Buffer.concat([PNG.subarray(0, 33), bloco, PNG.subarray(33)]);
    expect(prepararFotoDiario("obra.png", comExif)).toMatchObject({ ok: true, bytes: PNG });
  });

  it("remove EXIF, XMP e as respectivas flags de WebP", () => {
    const exifBloco = Buffer.alloc(8 + exif.length + exif.length % 2);
    exifBloco.write("EXIF");
    exifBloco.writeUInt32LE(exif.length, 4);
    exif.copy(exifBloco, 8);
    const xmpBloco = Buffer.from("584d5020020000004142", "hex");
    const extensao = Buffer.from("565038580a0000000c000000010000010000", "hex");
    const comMetadados = Buffer.concat([WEBP.subarray(0, 12), extensao, WEBP.subarray(12), exifBloco, xmpBloco]);
    comMetadados.writeUInt32LE(comMetadados.length - 8, 4);
    const esperado = Buffer.concat([WEBP.subarray(0, 12), extensao, WEBP.subarray(12)]);
    esperado[20] = 0;
    esperado.writeUInt32LE(esperado.length - 8, 4);
    expect(prepararFotoDiario("obra.webp", comMetadados)).toMatchObject({ ok: true, bytes: esperado });
  });
});
