/**
 * Stage 4 of the pipeline: the binary -> letters bridge.
 *
 * This stage exists because 3DES and acronym steganography are fundamentally
 * incompatible without it. 3DES emits arbitrary bytes (0x00-0xFF). Acronym
 * steganography carries data in the FIRST LETTER of each cover word, so it can
 * only express letters -- there is no English word beginning with byte 0x9F.
 *
 * Base64 cannot bridge them (no word starts with '+', '/', or a digit), and
 * neither can Base32 (digits 2-7). We need a letters-only radix.
 *
 * ALPHABET CHOICE: 23 letters, omitting Q, X and Z. Those three have almost no
 * common English words starting with them, so including them would force the
 * cover text to repeat "xylophone" and "xenon" constantly and stand out badly.
 * Since 23^2 = 529 comfortably exceeds 256, dropping them costs nothing: we
 * still encode exactly one byte per two letters.
 *
 * Tradeoff worth knowing: cover text produced this way never contains a word
 * starting with Q, X or Z. A determined statistical analyst could notice that.
 */

const ALPHABET = "ABCDEFGHIJKLMNOPRSTUVWY";
const RADIX = ALPHABET.length; // 23

export const COVER_ALPHABET = ALPHABET;
export const LETTERS_PER_BYTE = 2;
const LENGTH_HEADER_BYTES = 2;
const LENGTH_HEADER_LETTERS = LENGTH_HEADER_BYTES * LETTERS_PER_BYTE;

function bytesToLetters(data: Buffer): string {
  let out = "";
  for (const byte of data) {
    out += ALPHABET[Math.floor(byte / RADIX)] + ALPHABET[byte % RADIX];
  }
  return out;
}

function lettersToBytes(letters: string): Buffer {
  if (letters.length % LETTERS_PER_BYTE !== 0) {
    throw new Error(`Expected an even number of letters, got ${letters.length}.`);
  }

  const out = Buffer.alloc(letters.length / LETTERS_PER_BYTE);
  for (let i = 0; i < out.length; i++) {
    const hi = ALPHABET.indexOf(letters[i * 2]);
    const lo = ALPHABET.indexOf(letters[i * 2 + 1]);

    if (hi === -1 || lo === -1) {
      throw new Error(
        `Cover text contains a word starting with '${hi === -1 ? letters[i * 2] : letters[i * 2 + 1]}', ` +
          `which is outside the ${RADIX}-letter payload alphabet.`,
      );
    }

    const value = hi * RADIX + lo;
    if (value > 255) {
      throw new Error(`Letter pair '${letters.slice(i * 2, i * 2 + 2)}' decodes to ${value}, which is not a byte.`);
    }
    out[i] = value;
  }
  return out;
}

/**
 * Prefixes a 2-byte big-endian length so extraction knows exactly where the
 * payload ends. Without this, any stray word on the page (a page number, a
 * caption) would silently corrupt the decode.
 */
export function frame(payload: Buffer): string {
  if (payload.length > 0xffff) {
    throw new Error(`Payload is ${payload.length} bytes; the 2-byte length header caps it at 65535.`);
  }
  const header = Buffer.alloc(LENGTH_HEADER_BYTES);
  header.writeUInt16BE(payload.length, 0);
  return bytesToLetters(header) + bytesToLetters(payload);
}

/** Reads the length header, takes exactly that many bytes, ignores any trailing words. */
export function unframe(letters: string): Buffer {
  if (letters.length < LENGTH_HEADER_LETTERS) {
    throw new Error("Cover text is too short to contain a payload length header.");
  }

  const declared = lettersToBytes(letters.slice(0, LENGTH_HEADER_LETTERS)).readUInt16BE(0);
  const needed = LENGTH_HEADER_LETTERS + declared * LETTERS_PER_BYTE;

  if (letters.length < needed) {
    throw new Error(
      `Cover text is truncated: header declares ${declared} bytes (${needed} words) ` +
        `but only ${letters.length} words were found.`,
    );
  }

  return lettersToBytes(letters.slice(LENGTH_HEADER_LETTERS, needed));
}

/** How many cover words a payload of the given byte length will require. */
export function wordsRequired(payloadBytes: number): number {
  return LENGTH_HEADER_LETTERS + payloadBytes * LETTERS_PER_BYTE;
}
