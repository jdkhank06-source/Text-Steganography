import { deflateRawSync, inflateRawSync } from "node:zlib";

/**
 * Stage 2 of the pipeline: compression.
 *
 * This MUST run before encryption. Compression finds redundancy; encryption
 * destroys it. Compressing ciphertext saves nothing and costs header bytes.
 *
 * Raw deflate (not gzip) because we don't need gzip's 18-byte header/checksum
 * wrapper -- every byte here costs two words of cover text downstream.
 */
export function compress(data: Buffer): Buffer {
  return deflateRawSync(data, { level: 9 });
}

export function decompress(data: Buffer): Buffer {
  return inflateRawSync(data);
}
