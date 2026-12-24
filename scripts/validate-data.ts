import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Lexicon } from "../src/data/schema.ts";
import { validateLexicon } from "../src/data/validate.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const lexicon = JSON.parse(readFileSync(join(root, "data/lexicon.json"), "utf8")) as Lexicon;
const result = validateLexicon(lexicon);

if (!result.ok) {
  for (const issue of result.issues) {
    console.error(`${issue.level}: ${issue.message}`);
  }
  process.exit(1);
}

console.log(
  `Validation passed: ${result.wordCount} words, ${result.categoryCount} categories, ${result.issues.length} notes.`,
);
