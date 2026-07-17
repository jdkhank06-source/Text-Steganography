import { randomInt } from "node:crypto";
import { COVER_ALPHABET } from "./base23";
import { DICTIONARY, assertDictionaryCovers } from "./dictionary";

/**
 * Stage 5 of the pipeline: APNTSDP-style acronym steganography.
 *
 * The payload rides in the FIRST LETTER of each cover word, exactly like the
 * lecture example "All People Needs To Seem Different Places" -> APNTSDP.
 *
 * Capacity is one payload letter per cover word, which is why the cover text is
 * roughly 6x the size of the secret. That cost is inherent to the technique, not
 * to this implementation.
 *
 * The output is deliberately not grammatical -- each word's first letter is
 * forced by the ciphertext, so no word choice is free. The reference example is
 * itself ungrammatical ("Needs" should be "Need"), so the bar is a plausible
 * word sequence rather than natural prose.
 */

assertDictionaryCovers(COVER_ALPHABET);

function capitalize(word: string): string {
  return word[0].toUpperCase() + word.slice(1);
}

/** Letters -> cover words. Each letter picks a random word from its bucket. */
export function lettersToCover(letters: string): string {
  return [...letters]
    .map((letter) => {
      const bucket = DICTIONARY[letter];
      if (!bucket?.length) {
        throw new Error(`No cover words available for letter '${letter}'.`);
      }
      return capitalize(bucket[randomInt(bucket.length)]);
    })
    .join(" ");
}

/**
 * Cover words -> letters. Splits on runs of ASCII letters, so punctuation and
 * whitespace introduced by PDF rendering are ignored.
 */
export function coverToLetters(cover: string): string {
  const words = cover.match(/[A-Za-z]+/g) ?? [];
  return words.map((word) => word[0].toUpperCase()).join("");
}
