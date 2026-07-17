import { compress, decompress } from "./compress";
import { encrypt, decrypt } from "./crypto3des";
import { frame, unframe } from "./base23";
import { lettersToCover, coverToLetters } from "./acronym";
import { buildPdf, extractCoverText } from "./pdf";

/**
 * The full pipeline, in both directions.
 *
 *   EMBED    message -> compress -> 3DES -> base23 -> cover words -> PDF
 *   EXTRACT  PDF -> cover words -> base23 -> 3DES -> decompress -> message
 *
 * Every embed stage has exactly one inverse, applied in reverse order.
 */

export interface PipelineStats {
  plaintextBytes: number;
  compressedBytes: number;
  payloadBytes: number;
  coverWords: number;
  pdfPages: number;
}

export interface EmbedResult {
  pdfBase64: string;
  coverText: string;
  stats: PipelineStats;
}

export interface ExtractResult {
  message: string;
  coverText: string;
  stats: Omit<PipelineStats, "pdfPages">;
}

export async function embed(message: string, password: string): Promise<EmbedResult> {
  if (!message) throw new Error("Secret message is empty.");
  if (!password) throw new Error("Password is required.");

  const plaintext = Buffer.from(message, "utf8");
  const compressed = compress(plaintext);
  const payload = encrypt(compressed, password); // salt || iv || ciphertext
  const letters = frame(payload);
  const coverText = lettersToCover(letters);
  const pdfBytes = await buildPdf(coverText);

  const pdfPages = await countPages(pdfBytes);

  return {
    pdfBase64: Buffer.from(pdfBytes).toString("base64"),
    coverText,
    stats: {
      plaintextBytes: plaintext.length,
      compressedBytes: compressed.length,
      payloadBytes: payload.length,
      coverWords: letters.length,
      pdfPages,
    },
  };
}

export async function extract(pdfBytes: Uint8Array, password: string): Promise<ExtractResult> {
  if (!password) throw new Error("Password is required.");

  const coverText = await extractCoverText(pdfBytes);
  const letters = coverToLetters(coverText);
  const payload = unframe(letters);

  let compressed: Buffer;
  try {
    compressed = decrypt(payload, password);
  } catch {
    // 3DES-CBC has no authentication tag, so a wrong password surfaces as a
    // padding failure rather than an explicit "wrong key" signal.
    throw new Error("Decryption failed. The password is probably wrong, or the PDF text was altered.");
  }

  let plaintext: Buffer;
  try {
    plaintext = decompress(compressed);
  } catch {
    throw new Error("Decompression failed. The password is probably wrong, or the payload is corrupt.");
  }

  return {
    message: plaintext.toString("utf8"),
    coverText,
    stats: {
      plaintextBytes: plaintext.length,
      compressedBytes: compressed.length,
      payloadBytes: payload.length,
      coverWords: letters.length,
    },
  };
}

async function countPages(pdfBytes: Uint8Array): Promise<number> {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.load(pdfBytes);
  return doc.getPageCount();
}
