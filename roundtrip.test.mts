import { embed, extract } from "./src/lib/pipeline";

const PASSWORD = "correct horse battery staple";

async function check(label: string, message: string) {
  const e = await embed(message, PASSWORD);
  const pdf = Buffer.from(e.pdfBase64, "base64");
  const r = await extract(pdf, PASSWORD);

  const ok = r.message === message;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  console.log(
    `      ${e.stats.plaintextBytes}B plain -> ${e.stats.compressedBytes}B deflated -> ` +
      `${e.stats.payloadBytes}B payload -> ${e.stats.coverWords} words -> ${e.stats.pdfPages} pages`,
  );
  if (!ok) {
    console.log(`      expected: ${JSON.stringify(message.slice(0, 60))}`);
    console.log(`      got:      ${JSON.stringify(r.message.slice(0, 60))}`);
    process.exitCode = 1;
  }
  return e;
}

const first = await check("short message", "Attack at dawn");
console.log(`\n      cover text: ${first.coverText.slice(0, 90)}...\n`);

await check("long message", "The quarterly audit found discrepancies in three ledgers. ".repeat(6));
await check("unicode", "Meet at 4am — bring the café keys 🔑");
await check("single char", "x");

// Wrong password must fail, not return garbage.
const e = await embed("Attack at dawn", PASSWORD);
try {
  const r = await extract(Buffer.from(e.pdfBase64, "base64"), "wrong password");
  console.log(`FAIL  wrong password returned: ${JSON.stringify(r.message)}`);
  process.exitCode = 1;
} catch (err) {
  console.log(`PASS  wrong password rejected: ${(err as Error).message}`);
}

// Cover text must actually carry the acronym.
const { coverToLetters } = await import("./src/lib/acronym");
const letters = coverToLetters(first.coverText);
console.log(`\n      first 12 cover words -> "${letters.slice(0, 12)}"`);
