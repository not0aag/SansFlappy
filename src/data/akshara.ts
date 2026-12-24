const VIRAMA = "्";
const MATRAS = new Set(["ा", "ि", "ी", "ु", "ू", "ृ", "ॄ", "ॢ", "े", "ै", "ो", "ौ"]);
const MARKS = new Set(["ं", "ः", "ँ"]);

export interface AksharaParts {
  raw: string;
  consonants: string[];
  matra: string | null;
  marks: string[];
  hasVirama: boolean;
  inherentA: boolean;
}

/** Break a collected akshara into consonant(s) + mātrā + marks for the completion card. */
export function splitAkshara(akshara: string): AksharaParts {
  const raw = akshara.normalize("NFC");
  const chars = Array.from(raw);
  const consonants: string[] = [];
  const marks: string[] = [];
  let matra: string | null = null;
  let hasVirama = false;

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i]!;
    if (MATRAS.has(ch)) {
      matra = ch;
    } else if (ch === VIRAMA) {
      hasVirama = true;
    } else if (MARKS.has(ch)) {
      marks.push(ch);
    } else if (ch !== " ") {
      consonants.push(ch);
    }
  }

  const inherentA = consonants.length > 0 && !matra && !hasVirama && marks.length === 0;
  return { raw, consonants, matra, marks, hasVirama, inherentA };
}

export function describeAkshara(akshara: string): string {
  if (akshara === " ") return "space";
  const parts = splitAkshara(akshara);
  const bits: string[] = [];
  if (parts.consonants.length) bits.push(parts.consonants.join(" + ् + "));
  if (parts.matra) bits.push(`mātrā ${parts.matra}`);
  else if (parts.hasVirama) bits.push("virāma");
  else if (parts.inherentA) bits.push("inherent a");
  if (parts.marks.length) bits.push(parts.marks.join(" "));
  return bits.join(" · ") || akshara;
}

const SIMILAR: Record<string, string[]> = {
  ब: ["व", "भ"],
  व: ["ब", "ध"],
  ध: ["घ", "थ", "द"],
  घ: ["ध", "थ"],
  श: ["ष", "स"],
  ष: ["श", "स"],
  स: ["श", "ष"],
  ड: ["ढ", "द", "ड़"],
  ढ: ["ड", "ध"],
  ट: ["ठ", "त"],
  ठ: ["ट", "ढ"],
  त: ["ट", "न"],
  द: ["ड", "ध"],
  प: ["ष", "फ"],
  फ: ["प"],
  म: ["भ", "न"],
  भ: ["म", "ब"],
  न: ["ण", "म"],
  ण: ["न"],
  य: ["थ", "प"],
  र: ["ल"],
  ल: ["र"],
  च: ["ज", "छ"],
  ज: ["च"],
  क: ["फ", "ख"],
  ग: ["म", "घ"],
  ह: ["इ"],
  थ: ["ध", "य"],
  ख: ["ष", "क"],
};

const MATRA_SWAPS: Record<string, string[]> = {
  "": ["ा", "ि", "ी", "ु", "े"],
  "ा": ["", "ो", "ौ"],
  "ि": ["ी", "े", ""],
  "ी": ["ि", "े"],
  "ु": ["ू", ""],
  "ू": ["ु"],
  "ृ": ["ु", ""],
  "े": ["ै", "ि"],
  "ै": ["े"],
  "ो": ["ौ", "ा"],
  "ौ": ["ो"],
};

function applyMatra(base: string, matra: string): string {
  const parts = splitAkshara(base);
  if (!parts.consonants.length) return base;
  const stem = parts.consonants.join(VIRAMA);
  const marks = parts.marks.join("");
  if (!matra) {
    return parts.hasVirama ? `${stem}${VIRAMA}${marks}` : `${stem}${marks}`;
  }
  return `${stem}${matra}${marks}`;
}

function swapConsonant(akshara: string, next: string): string {
  const parts = splitAkshara(akshara);
  if (!parts.consonants.length) return akshara;
  const consonants = [...parts.consonants];
  consonants[consonants.length - 1] = next;
  let out = consonants.join(VIRAMA);
  if (parts.hasVirama) out += VIRAMA;
  if (parts.matra) out += parts.matra;
  out += parts.marks.join("");
  return out;
}

/** Visually similar distractor aksharas for temple-gate choices. */
export function similarAksharas(target: string, count: number, rng: () => number): string[] {
  const pool = new Set<string>();
  const parts = splitAkshara(target);
  const last = parts.consonants[parts.consonants.length - 1];
  if (last && SIMILAR[last]) {
    for (const alt of SIMILAR[last]) {
      const candidate = swapConsonant(target, alt);
      if (candidate !== target) pool.add(candidate);
    }
  }
  const matraKey = parts.matra ?? (parts.hasVirama ? VIRAMA : "");
  const swaps = MATRA_SWAPS[parts.matra ?? ""] ?? MATRA_SWAPS[""]!;
  for (const matra of swaps) {
    if (matra === matraKey) continue;
    const candidate = applyMatra(target, matra);
    if (candidate !== target) pool.add(candidate);
  }
  if (parts.marks.includes("ः")) pool.add(target.replace("ः", "ं"));
  if (parts.marks.includes("ं")) pool.add(target.replace("ं", "ः"));

  const list = Array.from(pool).filter((item) => item && item !== target);
  // Fisher-Yates with provided RNG
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  const chosen = list.slice(0, count);
  const fallback = ["क", "म", "त", "न", "र", "स", "य", "ल", "प", "द"];
  let f = 0;
  while (chosen.length < count && f < fallback.length) {
    const item = fallback[f]!;
    f += 1;
    if (item !== target && !chosen.includes(item)) chosen.push(item);
  }
  return chosen;
}

export const VARNAMALA = {
  vowels: ["अ", "आ", "इ", "ई", "उ", "ऊ", "ऋ", "ॠ", "ऌ", "ए", "ऐ", "ओ", "औ", "अं", "अः"],
  consonants: [
    ["क", "ख", "ग", "घ", "ङ"],
    ["च", "छ", "ज", "झ", "ञ"],
    ["ट", "ठ", "ड", "ढ", "ण"],
    ["त", "थ", "द", "ध", "न"],
    ["प", "फ", "ब", "भ", "म"],
    ["य", "र", "ल", "व"],
    ["श", "ष", "स", "ह"],
  ],
  matras: [
    ["अ", "—"],
    ["आ", "ा"],
    ["इ", "ि"],
    ["ई", "ी"],
    ["उ", "ु"],
    ["ऊ", "ू"],
    ["ऋ", "ृ"],
    ["ए", "े"],
    ["ऐ", "ै"],
    ["ओ", "ो"],
    ["औ", "ौ"],
  ],
} as const;
