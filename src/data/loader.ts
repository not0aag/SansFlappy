import type { Lexicon, LexiconWord } from "./schema";
import { validateLexicon } from "./validate";

export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || "./";
  const clean = path.replace(/^\.\//, "").replace(/^\//, "");
  return `${base}${clean}`;
}

export async function loadLexicon(): Promise<Lexicon> {
  const response = await fetch(assetUrl("data/lexicon.json"));
  if (!response.ok) {
    throw new Error(`Failed to load lexicon (${response.status})`);
  }
  const lexicon = (await response.json()) as Lexicon;
  const result = validateLexicon(lexicon);
  if (!result.ok) {
    const first = result.issues.find((issue) => issue.level === "error");
    throw new Error(first?.message ?? "Lexicon failed validation");
  }
  return lexicon;
}

export function wordsForCategories(lexicon: Lexicon, categoryIds: string[]): LexiconWord[] {
  const set = new Set(categoryIds);
  return lexicon.words.filter((word) => set.has(word.category));
}

export function wordById(lexicon: Lexicon, id: string): LexiconWord | undefined {
  return lexicon.words.find((word) => word.id === id);
}

export function collectibleLetters(word: LexiconWord): string[] {
  return word.letters.filter((letter) => letter !== " ");
}
