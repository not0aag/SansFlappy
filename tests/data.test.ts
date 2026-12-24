import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CATEGORY_LABELS, WORLDS } from "../src/data/categories";
import type { FixesReport, Lexicon } from "../src/data/schema";
import { validateLexicon } from "../src/data/validate";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const lexicon = JSON.parse(readFileSync(join(root, "data/lexicon.json"), "utf8")) as Lexicon;
const report = JSON.parse(readFileSync(join(root, "data/fixes-report.json"), "utf8")) as FixesReport;

describe("lexicon integrity", () => {
  it("keeps 38 categories and 705 words", () => {
    expect(lexicon.categoryCount).toBe(38);
    expect(lexicon.wordCount).toBe(705);
    expect(lexicon.categories).toHaveLength(38);
    expect(lexicon.words).toHaveLength(705);
  });

  it("passes schema validation", () => {
    const result = validateLexicon(lexicon);
    expect(result.issues.filter((issue) => issue.level === "error")).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it("requires letters to spell every name after NFC", () => {
    for (const word of lexicon.words) {
      expect(word.letters.join("").normalize("NFC")).toBe(word.name.normalize("NFC"));
      expect(word.iast.length).toBeGreaterThan(0);
      expect(word.letters.length).toBeGreaterThan(0);
    }
  });

  it("never hot-links remote images", () => {
    for (const word of lexicon.words) {
      expect(word.image).toBeTruthy();
      expect(word.image!.startsWith("images/")).toBe(true);
      expect(word.image).not.toMatch(/^https?:/);
      expect(existsSync(join(root, "public", word.image!))).toBe(true);
    }
  });

  it("uses human-readable labels and corrected typos", () => {
    expect(CATEGORY_LABELS.servies?.en).toBe("Services");
    expect(CATEGORY_LABELS.constillation?.en).toBe("Constellations & sky");
    expect(CATEGORY_LABELS.partsOfaPlant?.en).toBe("Parts of a plant");
    expect(lexicon.categories.every((category) => category.label.en && category.label.sa)).toBe(true);
  });

  it("assigns every category to a world", () => {
    const assigned = new Set(WORLDS.flatMap((world) => world.categories));
    expect(assigned.size).toBe(38);
    for (const category of lexicon.categories) {
      expect(assigned.has(category.id)).toBe(true);
    }
  });

  it("records the ten manual letter fixes and duplicate names", () => {
    expect(report.mismatchesFixed).toHaveLength(10);
    expect(report.duplicates.some((item) => item.name === "नागवल्ली")).toBe(true);
  });
});
