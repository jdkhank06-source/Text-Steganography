import { createCipheriv, createDecipheriv, pbkdf2Sync, randomBytes } from "node:crypto";

/**
 * Stage 3 of the pipeline: 3DES encryption.
 *
 * NOTE ON ALGORITHM CHOICE: 3DES is deprecated. NIST SP 800-131A disallowed it
 * after 2023, and its 64-bit block size makes it vulnerable to the Sweet32
 * birthday attack. It is used here because the project specification requires
 * it. AES-256-GCM would be the production choice -- it is faster, has a 128-bit
 * block, and provides authentication, which 3DES-CBC lacks entirely.
 *
 * Wire format produced by encrypt():
 *
 *   salt (8 bytes) || iv (8 bytes) || ciphertext (multiple of 8)
 *
 * The salt and IV are NOT secret and must travel with the ciphertext -- without
 * them decryption is impossible. The password is the only secret, and it never
 * enters the PDF; the user supplies it at both ends.
 */

const ALGORITHM = "des-ede3-cbc";
const KEY_BYTES = 24; // 3-key EDE: K1, K2, K3 at 8 bytes each
const IV_BYTES = 8; // must equal the 3DES block size
const SALT_BYTES = 8;
const PBKDF2_ROUNDS = 100_000;

export const HEADER_BYTES = SALT_BYTES + IV_BYTES;

function deriveKey(password: string, salt: Buffer): Buffer {
  return pbkdf2Sync(password, salt, PBKDF2_ROUNDS, KEY_BYTES, "sha256");
}

export function encrypt(plaintext: Buffer, password: string): Buffer {
  const salt = randomBytes(SALT_BYTES);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, deriveKey(password, salt), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return Buffer.concat([salt, iv, ciphertext]);
}

export function decrypt(packed: Buffer, password: string): Buffer {
  if (packed.length < HEADER_BYTES + 8) {
    throw new Error("Recovered payload is too short to be a valid 3DES package.");
  }

  const salt = packed.subarray(0, SALT_BYTES);
  const iv = packed.subarray(SALT_BYTES, HEADER_BYTES);
  const ciphertext = packed.subarray(HEADER_BYTES);

  if (ciphertext.length % 8 !== 0) {
    throw new Error(
      `Ciphertext is ${ciphertext.length} bytes, not a multiple of the 8-byte 3DES block size.`,
    );
  }

  const decipher = createDecipheriv(ALGORITHM, deriveKey(password, salt), iv);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}
