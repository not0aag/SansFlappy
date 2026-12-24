import { hashString, mulberry32, shuffle } from "../core/rng";
import type { LexiconWord } from "../data/schema";

export function dailyChallenge(words: LexiconWord[], dateKey: string, count = 8): LexiconWord[] {
  const rng = mulberry32(hashString(`sabda-yatra:${dateKey}`));
  return shuffle(words, rng).slice(0, Math.min(count, words.length));
}
