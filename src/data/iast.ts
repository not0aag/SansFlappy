const INDEPENDENT_VOWELS: Record<string, string> = {
  अ: "a",
  आ: "ā",
  इ: "i",
  ई: "ī",
  उ: "u",
  ऊ: "ū",
  ऋ: "ṛ",
  ॠ: "ṝ",
  ऌ: "ḷ",
  ॡ: "ḹ",
  ए: "e",
  ऐ: "ai",
  ओ: "o",
  औ: "au",
};

const CONSONANTS: Record<string, string> = {
  क: "k",
  ख: "kh",
  ग: "g",
  घ: "gh",
  ङ: "ṅ",
  च: "c",
  छ: "ch",
  ज: "j",
  झ: "jh",
  ञ: "ñ",
  ट: "ṭ",
  ठ: "ṭh",
  ड: "ḍ",
  ढ: "ḍh",
  ण: "ṇ",
  त: "t",
  थ: "th",
  द: "d",
  ध: "dh",
  न: "n",
  प: "p",
  फ: "ph",
  ब: "b",
  भ: "bh",
  म: "m",
  य: "y",
  र: "r",
  ल: "l",
  व: "v",
  श: "ś",
  ष: "ṣ",
  स: "s",
  ह: "h",
  ळ: "ḷ",
};

const MATRAS: Record<string, string> = {
  "ा": "ā",
  "ि": "i",
  "ी": "ī",
  "ु": "u",
  "ू": "ū",
  "ृ": "ṛ",
  "ॄ": "ṝ",
  "ॢ": "ḷ",
  "े": "e",
  "ै": "ai",
  "ो": "o",
  "ौ": "au",
};

const VIRAMA = "्";
const ANUSVARA = "ं";
const VISARGA = "ः";
const CHANDRABINDU = "ँ";
const AVAGRAHA = "ऽ";
const NUKTA = "़";

const DIGITS: Record<string, string> = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
};

function consumeMarks(chars: string[], index: number): { marks: string; next: number } {
  let marks = "";
  let i = index;
  while (i < chars.length) {
    const ch = chars[i];
    if (ch === ANUSVARA) {
      marks += "ṃ";
      i += 1;
    } else if (ch === VISARGA) {
      marks += "ḥ";
      i += 1;
    } else if (ch === CHANDRABINDU) {
      marks += "m̐";
      i += 1;
    } else {
      break;
    }
  }
  return { marks, next: i };
}

/** Deterministic Devanagari → IAST transliteration. */
export function toIast(input: string): string {
  const text = input.normalize("NFC");
  const chars = Array.from(text);
  let out = "";
  let i = 0;

  while (i < chars.length) {
    const ch = chars[i]!;

    if (ch === " " || ch === "-" || ch === "।" || ch === "॥") {
      out += ch === "।" ? "." : ch === "॥" ? ".." : ch;
      i += 1;
      continue;
    }

    if (DIGITS[ch]) {
      out += DIGITS[ch];
      i += 1;
      continue;
    }

    if (ch === AVAGRAHA) {
      out += "'";
      i += 1;
      continue;
    }

    if (INDEPENDENT_VOWELS[ch]) {
      out += INDEPENDENT_VOWELS[ch];
      i += 1;
      const { marks, next } = consumeMarks(chars, i);
      out += marks;
      i = next;
      continue;
    }

    if (CONSONANTS[ch]) {
      out += CONSONANTS[ch];
      i += 1;
      if (chars[i] === NUKTA) i += 1;

      if (chars[i] === VIRAMA) {
        i += 1;
      } else if (chars[i] && MATRAS[chars[i]!]) {
        out += MATRAS[chars[i]!]!;
        i += 1;
      } else {
        out += "a";
      }

      const { marks, next } = consumeMarks(chars, i);
      out += marks;
      i = next;
      continue;
    }

    if (MATRAS[ch] || ch === VIRAMA || ch === ANUSVARA || ch === VISARGA || ch === CHANDRABINDU) {
      // Isolated combining marks: emit a readable fallback rather than dropping them.
      if (MATRAS[ch]) out += MATRAS[ch];
      else if (ch === ANUSVARA) out += "ṃ";
      else if (ch === VISARGA) out += "ḥ";
      else if (ch === CHANDRABINDU) out += "m̐";
      i += 1;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

export function isDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}
