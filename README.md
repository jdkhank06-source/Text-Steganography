# Text Steganography — 3DES over PDF

Hides an encrypted, compressed secret message inside the **first letters** of innocuous-looking
cover text, rendered onto the back pages of a PDF.

```
Secret message → Deflate → 3DES → Base23 → Acronym cover text → PDF
```

Built with Next.js 16 (App Router), TypeScript, and Tailwind CSS 4.

---

## Table of contents

1. [The idea in one minute](#the-idea-in-one-minute)
2. [Running it](#running-it)
3. [The two pipelines](#the-two-pipelines)
4. [Why the stages are in this order](#why-the-stages-are-in-this-order)
5. [Module reference — every function](#module-reference--every-function)
6. [Wire format](#wire-format)
7. [Worked example with real numbers](#worked-example-with-real-numbers)
8. [Design decisions and tradeoffs](#design-decisions-and-tradeoffs)
9. [Known limitations](#known-limitations)
10. [Testing](#testing)
11. [Project structure](#project-structure)

---

## The idea in one minute

**Cryptography** makes a message *unreadable*. **Steganography** makes it *unnoticeable*. This app
does both, in that order.

The hiding technique is **acronym steganography**, the APNTSDP method: the payload rides in the
first letter of each cover word, exactly like the classic example

> **A**ll **P**eople **N**eeds **T**o **S**eem **D**ifferent **P**laces → `APNTSDP`

So a reader sees a paragraph of ordinary (if slightly odd) English. An attacker who reads only the
first letters gets `AACTFGDUJEB…` — which is 3DES ciphertext, and useless without the password.

The password is **never** written into the PDF. It is the only secret; the user supplies it at both
ends.

---

## Running it

```bash
cd stego-app
npm install
npm run dev
```

Then open <http://localhost:3000> (Next.js picks another port, e.g. 3001, if 3000 is busy — check the
terminal output).

Requires **Node.js 20.9+** (Next.js 16 minimum). Developed against Node 22.

### Using it

**Hide tab** — type a secret, set a password, click *Hide in PDF*. You get a per-stage byte
breakdown, a preview of the generated cover text, and a *Download PDF* button.

**Reveal tab** — upload that PDF, enter the same password, click *Reveal message*.

---

## The two pipelines

Embedding and extracting are mirror images. **Every embed stage has exactly one inverse, applied in
reverse order.** This is the single most important thing to understand about the codebase.

### Embed

| # | Stage | Module | Function | In → Out |
|---|-------|--------|----------|----------|
| 1 | Read secret | — | — | `string` → `Buffer` |
| 2 | Compress | `compress.ts` | `compress()` | `Buffer` → `Buffer` |
| 3 | Encrypt | `crypto3des.ts` | `encrypt()` | `Buffer` → `Buffer` (salt‖iv‖ct) |
| 4 | Binary → letters | `base23.ts` | `frame()` | `Buffer` → `string` (A–Y) |
| 5 | Letters → words | `acronym.ts` | `lettersToCover()` | `string` → `string` (cover text) |
| 6 | Render | `pdf.ts` | `buildPdf()` | `string` → `Uint8Array` (PDF) |

### Extract

| # | Stage | Module | Function | In → Out |
|---|-------|--------|----------|----------|
| 1 | Read PDF text | `pdf.ts` | `extractCoverText()` | `Uint8Array` → `string` |
| 2 | Words → letters | `acronym.ts` | `coverToLetters()` | `string` → `string` |
| 3 | Letters → binary | `base23.ts` | `unframe()` | `string` → `Buffer` |
| 4 | Decrypt | `crypto3des.ts` | `decrypt()` | `Buffer` → `Buffer` |
| 5 | Decompress | `compress.ts` | `decompress()` | `Buffer` → `Buffer` |
| 6 | Decode text | — | — | `Buffer` → `string` |

Both directions are orchestrated by `pipeline.ts` (`embed()` / `extract()`).

---

## Why the stages are in this order

Three ordering decisions carry the whole design.

### 1. Compress **before** encrypt — not after

This is the most common mistake in this kind of project, and it is worth being able to defend.

Compression works by finding **redundancy and repeated patterns**. Encryption's entire purpose is to
**destroy** patterns — well-formed 3DES ciphertext is statistically indistinguishable from random
noise. Random data is incompressible.

So `encrypt → compress` gives you all the cost of compression and **none** of the benefit; deflate
would typically make ciphertext slightly *larger* by adding its own header while finding nothing to
squeeze. `compress → encrypt` actually shrinks the payload, and every byte saved here saves **two
cover words** downstream.

> **Caveat for completeness:** compress-then-encrypt has a known weakness — the CRIME/BREACH attacks,
> where compression ratio leaks information about the plaintext. Those require an attacker to
> repeatedly inject chosen text into the same compression context (e.g. a browser hitting an HTTPS
> endpoint). A static payload baked into a PDF is not that scenario, so compress-first is correct here.

### 2. The Base23 bridge is mandatory, not decoration

3DES and acronym steganography are **fundamentally incompatible** without a bridge stage.

3DES emits arbitrary bytes, `0x00`–`0xFF`. Acronym steganography carries data in the first letter of
a word, so it can only express **letters** — there is no English word beginning with byte `0x9F`.

Base64 can't bridge them (no word starts with `+`, `/`, or a digit). Base32 can't either (digits
2–7). We need a **letters-only radix**, which is what `base23.ts` provides.

### 3. Salt and IV travel with the payload; the password does not

The salt and IV are **not secret** — they exist so the same message encrypted twice produces
different ciphertext. But decryption is impossible without them, so they are packaged **into** the
hidden bits alongside the ciphertext.

The password never enters the PDF. That asymmetry is what makes this a real cryptosystem rather than
a puzzle.

---

## Module reference — every function

### `src/lib/compress.ts`

Stage 2 (embed) / stage 5 (extract) — compression.

#### `compress(data: Buffer): Buffer`
Raw-deflate at level 9. Uses **raw** deflate rather than gzip because gzip's ~18-byte
header/checksum wrapper would cost ~36 cover words for nothing.

#### `decompress(data: Buffer): Buffer`
Inverse (`inflateRawSync`). Throws if the data is not valid deflate — which is also how a wrong
password can surface if it happens to survive padding validation.

---

### `src/lib/crypto3des.ts`

Stage 3 (embed) / stage 4 (extract) — encryption.

#### Constants

| Constant | Value | Why |
|----------|-------|-----|
| `ALGORITHM` | `des-ede3-cbc` | 3-key EDE: Encrypt(K1) → Decrypt(K2) → Encrypt(K3) |
| `KEY_BYTES` | 24 | Three 8-byte keys; 168 bits of entropy |
| `IV_BYTES` | 8 | Must equal the 3DES block size |
| `SALT_BYTES` | 8 | PBKDF2 salt |
| `PBKDF2_ROUNDS` | 100,000 | Password stretching |
| `HEADER_BYTES` | 16 | `SALT_BYTES + IV_BYTES` — exported for the wire format |

#### `deriveKey(password, salt): Buffer` *(private)*
PBKDF2-HMAC-SHA256, 100k rounds → 24 bytes. Users type a password, but 3DES needs 24 raw key bytes;
this bridges the two. The salt makes precomputed rainbow tables useless.

#### `encrypt(plaintext: Buffer, password: string): Buffer`
Generates a random salt and IV, derives the key, encrypts with 3DES-CBC (PKCS#7 padding applied
automatically by Node), and returns `salt ‖ iv ‖ ciphertext`.

#### `decrypt(packed: Buffer, password: string): Buffer`
Splits `packed` back into salt / IV / ciphertext, re-derives the key from the supplied password, and
decrypts. Validates two things before trying:
- the package is at least `HEADER_BYTES + 8` bytes long,
- the ciphertext length is a multiple of the 8-byte block size.

> **On the algorithm choice:** 3DES is deprecated. NIST SP 800-131A disallowed it after 2023, and its
> 64-bit block size makes it vulnerable to the **Sweet32** birthday attack. It is used here because
> the project specification requires it. AES-256-GCM would be the production choice — faster, 128-bit
> block, and it provides *authentication*, which 3DES-CBC lacks entirely.

---

### `src/lib/base23.ts`

Stage 4 (embed) / stage 3 (extract) — the binary ↔ letters bridge.

#### Constants

| Constant | Value |
|----------|-------|
| `ALPHABET` | `ABCDEFGHIJKLMNOPRSTUVWY` — 23 letters, **no Q, X or Z** |
| `RADIX` | 23 |
| `LETTERS_PER_BYTE` | 2 |
| `LENGTH_HEADER_BYTES` | 2 (big-endian `uint16`) |

**Why 23 letters?** Q, X and Z have almost no common English words starting with them. Including them
would force the cover text to repeat `xylophone` and `xenon` constantly and stand out badly. Since
23² = 529 comfortably exceeds 256, dropping them costs **nothing** — still exactly one byte per two
letters.

#### `bytesToLetters(data: Buffer): string` *(private)*
Each byte `b` becomes two letters: `ALPHABET[⌊b / 23⌋] + ALPHABET[b % 23]`. The high index maxes at
`⌊255 / 23⌋ = 11`, so both indices always land inside the alphabet.

#### `lettersToBytes(letters: string): Buffer` *(private)*
Inverse: `value = hi × 23 + lo`. Throws on an odd letter count, on a letter outside the alphabet
(i.e. a cover word starting with Q/X/Z), or if a pair decodes above 255.

#### `frame(payload: Buffer): string`
Prefixes a 2-byte big-endian length, then encodes header **and** payload to letters. Without this
header, any stray word on the page (a caption, a page number) would silently corrupt the decode.
Caps payloads at 65,535 bytes.

#### `unframe(letters: string): Buffer`
Reads the 4-letter length header, takes **exactly** that many bytes, and **ignores any trailing
words**. This is what makes extraction robust against extra text on the page.

#### `wordsRequired(payloadBytes: number): number`
`4 + payloadBytes × 2`. Capacity-planning helper.

---

### `src/lib/dictionary.ts`

Cover-word source.

#### `DICTIONARY: Record<string, string[]>`
One bucket per alphabet letter (23 buckets), ~30 words each. Every word is **pure ASCII letters** —
no apostrophes, hyphens or digits — so that PDF text extraction and word-splitting stay unambiguous
on the way back out.

Bucket size matters for plausibility: with only a handful of words per letter, the same word repeats
across a long cover paragraph and the text reads as an obvious generated list.

#### `assertDictionaryCovers(alphabet: string): void`
Fails fast at module load if any alphabet letter has no words. Without this, a missing bucket would
only surface as a runtime crash on the unlucky byte that happens to need it.

---

### `src/lib/acronym.ts`

Stage 5 (embed) / stage 2 (extract) — the actual steganography.

#### `capitalize(word: string): string` *(private)*
Title-cases a word, matching the `All People Needs To Seem…` reference style.

#### `lettersToCover(letters: string): string`
Letters → cover words. For each letter, picks a **random** word from that letter's bucket (using
`node:crypto`'s `randomInt`, not `Math.random`) and joins with spaces.

Randomness matters: a deterministic pick would emit the same word for the same letter every time,
making the cipher trivially visible as a repeating pattern.

> The output is deliberately **not grammatical**. Each word's first letter is forced by the
> ciphertext, so no word choice is free. The reference example is itself ungrammatical ("Needs"
> should be "Need"), so the bar is a plausible word *sequence*, not natural prose.

#### `coverToLetters(cover: string): string`
Cover words → letters. Splits on runs of ASCII letters via `/[A-Za-z]+/g`, so punctuation, line
breaks and whitespace introduced by PDF rendering are all ignored. Takes each word's first character,
uppercased.

---

### `src/lib/pdf.ts`

Stage 6 (embed) / stage 1 (extract) — the carrier.

#### Layout constants
A4 (595×842pt), 60pt margins, 11pt Helvetica, 16pt line height.

#### `wrapToLines(text, font, size, maxWidth): string[]` *(private)*
Greedy word-wrap. `pdf-lib` does not wrap text automatically, so this measures each candidate line
with `font.widthOfTextAtSize()` and breaks before overflow.

#### `buildPdf(coverText: string): Promise<Uint8Array>`
Builds the document:
- **Page 1** — an innocuous "Quarterly Circulation Notice" front page. Never read back.
- **Pages 2..N** — the cover text, wrapped and paginated across as many pages as needed.

**The page split is load-bearing.** Extraction reads pages 2..N and ignores page 1, so the front
matter can say anything without corrupting the payload. Page 1 is therefore always *exactly* one
page.

#### `extractCoverText(pdfBytes: Uint8Array): Promise<string>`
Uses `unpdf` to pull per-page text (`mergePages: false`), discards page 1, and joins the rest.
Throws a clear error if the PDF has fewer than 2 pages.

---

### `src/lib/pipeline.ts`

Orchestration.

#### `embed(message: string, password: string): Promise<EmbedResult>`
Runs stages 1→6 and returns:

```ts
{
  pdfBase64: string;    // the PDF, base64-encoded for JSON transport
  coverText: string;    // shown in the UI so the technique is visible
  stats: {
    plaintextBytes, compressedBytes, payloadBytes, coverWords, pdfPages
  }
}
```

#### `extract(pdfBytes: Uint8Array, password: string): Promise<ExtractResult>`
Runs the inverse. Wraps the two failure-prone stages in `try/catch` to convert low-level errors into
readable messages:
- `decrypt()` failing → *"Decryption failed. The password is probably wrong…"*
- `decompress()` failing → *"Decompression failed…"*

Both are hedged with "probably" **on purpose**: 3DES-CBC has no authentication tag, so a wrong
password surfaces as a *padding* failure rather than an explicit "wrong key" signal. The code cannot
actually distinguish a wrong password from a tampered PDF. (AES-**GCM** could — another reason it
would be the better production choice.)

#### `countPages(pdfBytes): Promise<number>` *(private)*
Reloads the rendered PDF and counts pages, rather than predicting the count from line arithmetic.

---

### `src/app/api/embed/route.ts`

`POST /api/embed` — JSON in, JSON out.

```jsonc
// request
{ "message": "Attack at dawn", "password": "hunter2" }
// response 200
{ "pdfBase64": "...", "coverText": "Another Attend Begin...", "stats": { ... } }
// response 400
{ "error": "Secret message is empty." }
```

`export const runtime = "nodejs"` is **required** — `node:crypto` and `node:zlib` are unavailable on
the Edge runtime.

### `src/app/api/extract/route.ts`

`POST /api/extract` — `multipart/form-data` in (fields `pdf`, `password`), JSON out. Validates that
`pdf` is actually a `File` before touching it.

---

### `src/app/page.tsx`

Client component (`"use client"`), tabbed UI.

| Function | Role |
|----------|------|
| `Home()` | Root component; owns all state and the Hide/Reveal tab switch |
| `StageTable({ stats })` | Renders the per-stage byte breakdown — the pipeline made visible |
| `handleHide()` | POSTs JSON to `/api/embed`, stores the result |
| `handleReveal()` | POSTs `FormData` to `/api/extract`, stores the recovered message |
| `downloadPdf()` | Decodes `pdfBase64` → `Blob` → triggers a browser download |

---

## Wire format

What is actually hidden in the cover text:

```
┌────────────┬──────────┬──────────┬─────────────────────────┐
│ length     │ salt     │ IV       │ ciphertext              │
│ 2 bytes    │ 8 bytes  │ 8 bytes  │ multiple of 8           │
│ (uint16 BE)│          │          │                         │
└────────────┴──────────┴──────────┴─────────────────────────┘
     ↑             └──────── produced by encrypt() ──────────┘
  added by frame()
```

Every byte becomes **2 letters**, and every letter becomes **1 cover word**.

```
cover words = 4 + (16 + ciphertextBytes) × 2
```

Only the **password** is secret. Length, salt and IV are all public by design.

---

## Worked example with real numbers

Hiding `Attack at dawn`:

| Stage | Size | Note |
|-------|------|------|
| Plaintext | 14 bytes | |
| After deflate | **16 bytes** | *grew!* — see below |
| After 3DES (+salt+IV) | 40 bytes | 16 B header + 24 B ciphertext |
| After Base23 | 84 letters | 4 header + 80 payload |
| Cover text | **84 words** | ~6× the secret |
| PDF | 2 pages | 1 front + 1 cover |

### Compression can make short messages *bigger*

At 14 bytes, deflate's own overhead exceeds anything it can save — 14 → 16 bytes. This is **expected
and correct**, not a bug. The stage earns its place on realistic input:

| Secret | Plain | Deflated | Payload | Words |
|--------|-------|----------|---------|-------|
| `Attack at dawn` | 14 B | 16 B ↑ | 40 B | 84 |
| A repetitive paragraph | 348 B | **64 B** ↓ | 88 B | 180 |
| `Meet at the library at 4am…` | 50 B | 46 B ↓ | 64 B | 132 |

**Demo with a paragraph, not a phrase**, if you want compression to look good.

---

## Design decisions and tradeoffs

| Decision | Rationale | Cost |
|----------|-----------|------|
| Compress before encrypt | Ciphertext is incompressible | CRIME-class leak (not applicable here) |
| Raw deflate over gzip | Saves ~18 bytes ≈ 36 cover words | None |
| Base23, dropping Q/X/Z | Natural word variety | Cover text never contains a Q/X/Z word |
| 2 letters per byte | Simple, byte-aligned, no leading-zero problems | ~17% worse than big-number base23 (4.0 vs 4.7 bits/letter) |
| Length header | Trailing page text can't corrupt the decode | 4 extra words |
| `randomInt` over `Math.random` | Deterministic picks would expose the pattern | None |
| Front page excluded from extraction | Front matter can say anything | Front page fixed at exactly 1 page |
| PBKDF2 100k rounds | Slows offline password guessing | ~100 ms per operation |

---

## Known limitations

**Capacity is the big one.** Acronym steganography carries **one payload letter per cover word** —
that is inherent to the technique, not to this implementation. Cover text runs ~6× the secret's size,
and it scales linearly: a 500-character secret needs roughly 700 words, about three pages of word
salad. Fine for a paragraph; impractical for a document.

**The cover text is not natural English.** Each word's first letter is forced, so the output reads as
an odd word sequence. A human skimming it would find it strange, even though the *bits* are perfectly
hidden.

**No Q, X or Z words ever appear.** A determined statistical analyst could notice this fingerprint.

**No authentication.** 3DES-CBC provides confidentiality only. The app cannot distinguish a wrong
password from a deliberately tampered PDF — both surface as a padding failure. AES-GCM would fix
this.

**3DES is deprecated.** See the `crypto3des.ts` section above. Retained per the project spec.

**Text-extraction dependency.** Extraction relies on the PDF's text layer. Printing and re-scanning
the PDF destroys the payload completely.

---

## Testing

```bash
npx tsx roundtrip.test.mts
```

Covers: short message, long message, Unicode (including emoji), single character, wrong-password
rejection, and verifies that the cover text genuinely carries the acronym.

`demo-notice.pdf` in the project root is a real stego PDF produced by a live API round-trip — open it
to see the front page / back page split.

---

## Project structure

```
stego-app/
├── src/
│   ├── lib/
│   │   ├── compress.ts      # stage 2/5 — deflate
│   │   ├── crypto3des.ts    # stage 3/4 — 3DES + PBKDF2
│   │   ├── base23.ts        # stage 4/3 — binary ↔ letters bridge
│   │   ├── dictionary.ts    # cover-word buckets, 23 letters
│   │   ├── acronym.ts       # stage 5/2 — APNTSDP steganography
│   │   ├── pdf.ts           # stage 6/1 — carrier
│   │   └── pipeline.ts      # orchestration
│   └── app/
│       ├── api/embed/route.ts
│       ├── api/extract/route.ts
│       ├── page.tsx         # Hide / Reveal UI
│       └── layout.tsx
├── roundtrip.test.mts
└── demo-notice.pdf
```

### Dependencies

| Package | Role |
|---------|------|
| `next`, `react` | Framework |
| `pdf-lib` | PDF generation |
| `unpdf` | PDF text extraction |
| `tailwindcss` | Styling |
| `node:crypto`, `node:zlib` | 3DES, PBKDF2, deflate — built in, no dependency |
