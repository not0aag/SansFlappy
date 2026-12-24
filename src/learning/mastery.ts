import type { Lexicon, LexiconWord } from "../data/schema";
import type { SaveData } from "../progress/save";

export function categoryCompletion(lexicon: Lexicon, save: SaveData, categoryId: string): number {
  const words = lexicon.words.filter((word) => word.category === categoryId);
  if (!words.length) return 0;
  const done = words.filter((word) => (save.collected[word.id]?.completions ?? 0) > 0).length;
  return done / words.length;
}

export function worldCompletion(lexicon: Lexicon, save: SaveData, worldId: string): number {
  const world = lexicon.worlds.find((item) => item.id === worldId);
  if (!world) return 0;
  const words = lexicon.words.filter((word) => world.categories.includes(word.category));
  if (!words.length) return 0;
  const done = words.filter((word) => (save.collected[word.id]?.completions ?? 0) > 0).length;
  return done / words.length;
}

export function nextJourneyWord(
  words: LexiconWord[],
  save: SaveData,
): LexiconWord | undefined {
  return words.find((word) => (save.collected[word.id]?.completions ?? 0) === 0) ?? words[0];
}

export function unlockWorlds(lexicon: Lexicon, save: SaveData): string[] {
  const unlocked = new Set(save.unlockedWorlds);
  for (let i = 0; i < lexicon.worlds.length - 1; i += 1) {
    const world = lexicon.worlds[i]!;
    const next = lexicon.worlds[i + 1]!;
    if (worldCompletion(lexicon, save, world.id) >= 0.35) {
      unlocked.add(next.id);
    }
  }
  if (save.stats.words >= 12) unlocked.add(lexicon.worlds[1]?.id ?? "home");
  return Array.from(unlocked);
}

export const ACHIEVEMENTS: Array<{ id: string; title: string; test: (save: SaveData) => boolean }> = [
  { id: "first-word", title: "First śabda", test: (save) => save.stats.words >= 1 },
  { id: "ten-words", title: "Ten words in the kośa", test: (save) => Object.keys(save.collected).length >= 10 },
  { id: "fifty-words", title: "Fifty words remembered", test: (save) => Object.keys(save.collected).length >= 50 },
  { id: "hundred-words", title: "A hundred-word garland", test: (save) => Object.keys(save.collected).length >= 100 },
  { id: "endless-500", title: "Endless flight", test: (save) => save.stats.bestEndless >= 500 },
  { id: "daily", title: "Daily yātrā", test: (save) => save.lastDaily !== null },
];
