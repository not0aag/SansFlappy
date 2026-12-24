import type { Lexicon, LexiconWord } from "./schema";

export interface ValidationIssue {
  level: "error" | "warning";
  message: string;
}

export interface ValidationResult {
  ok: boolean;
  issues: ValidationIssue[];
  wordCount: number;
  categoryCount: number;
}

function nfc(value: string): string {
  return value.normalize("NFC");
}

export function validateWord(word: LexiconWord): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!word.id) issues.push({ level: "error", message: "Word is missing id" });
  if (!word.name) issues.push({ level: "error", message: `${word.id}: missing name` });
  if (!word.iast) issues.push({ level: "error", message: `${word.id}: missing iast` });
  if (!Array.isArray(word.letters) || word.letters.length === 0) {
    issues.push({ level: "error", message: `${word.id}: missing letters` });
  } else {
    const joined = nfc(word.letters.join(""));
    const name = nfc(word.name);
    if (joined !== name) {
      issues.push({
        level: "error",
        message: `${word.id}: letters.join("") !== name (${joined} vs ${name})`,
      });
    }
    if (word.letters.some((letter) => /[A-Za-z]/.test(letter))) {
      issues.push({ level: "error", message: `${word.id}: latin characters in letters` });
    }
  }
  if (word.image && /^https?:\/\//i.test(word.image)) {
    issues.push({ level: "error", message: `${word.id}: remote image URL is not allowed` });
  }
  if (word.image && !word.image.startsWith("images/")) {
    issues.push({ level: "error", message: `${word.id}: image path must be local under images/` });
  }
  return issues;
}

export function validateLexicon(lexicon: Lexicon): ValidationResult {
  const issues: ValidationIssue[] = [];
  if (lexicon.categoryCount !== 38) {
    issues.push({
      level: "error",
      message: `Expected 38 categories, found ${lexicon.categoryCount}`,
    });
  }
  if (lexicon.wordCount !== 705) {
    issues.push({ level: "error", message: `Expected 705 words, found ${lexicon.wordCount}` });
  }
  if (lexicon.categories.length !== lexicon.categoryCount) {
    issues.push({ level: "error", message: "categoryCount does not match categories array" });
  }
  if (lexicon.words.length !== lexicon.wordCount) {
    issues.push({ level: "error", message: "wordCount does not match words array" });
  }

  const ids = new Set<string>();
  for (const word of lexicon.words) {
    if (ids.has(word.id)) {
      issues.push({ level: "error", message: `Duplicate word id ${word.id}` });
    }
    ids.add(word.id);
    issues.push(...validateWord(word));
  }

  const worldCats = new Set(lexicon.worlds.flatMap((world) => world.categories));
  for (const category of lexicon.categories) {
    if (!worldCats.has(category.id)) {
      issues.push({ level: "error", message: `Category ${category.id} is not assigned to a world` });
    }
    if (!category.label.en || !category.label.sa) {
      issues.push({ level: "error", message: `Category ${category.id} is missing labels` });
    }
  }

  return {
    ok: issues.every((issue) => issue.level !== "error"),
    issues,
    wordCount: lexicon.words.length,
    categoryCount: lexicon.categories.length,
  };
}
