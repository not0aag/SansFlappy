import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { CATEGORY_LABELS, WORLDS, worldForCategory } from "../src/data/categories.ts";
import { toIast } from "../src/data/iast.ts";
import type {
  FixesReport,
  Lexicon,
  LexiconCategory,
  LexiconWord,
  SourceData,
} from "../src/data/schema.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = join(root, "data/source/gameData.json");
const imagesRoot = join(root, "public/images");
const outLexicon = join(root, "data/lexicon.json");
const outPublic = join(root, "public/data/lexicon.json");
const outReport = join(root, "data/fixes-report.json");

const LETTER_FIXES: Record<string, { letters: string[]; reason: string }> = {
  "individualType::देवः": {
    letters: ["दे", "वः"],
    reason: "Restored missing visarga so letters spell देवः.",
  },
  "bodyParts::गृहम्": {
    letters: ["गृ", "ह", "म्"],
    reason: "Removed stray Latin s from the final akshara.",
  },
  "reptiles::यूकः": {
    letters: ["यू", "कः"],
    reason: "Letters spelled मशकः; restored यूकः.",
  },
  "vegetables::कोशातकी": {
    letters: ["को", "शा", "त", "की"],
    reason: "Restored missing त so letters spell कोशातकी.",
  },
  "plantTypes::अश्वत्थः": {
    letters: ["अ", "श्व", "त्थः"],
    reason: "Letters spelled लज्जालुसस्यम्; restored अश्वत्थः.",
  },
  "landscapes::सूर्यास्तः": {
    letters: ["सू", "र्या", "स्तः"],
    reason: "Corrected र्यो to र्या so letters spell सूर्यास्तः.",
  },
  "dressTypes::पूर्णबाहुकं युतकम्": {
    letters: ["पू", "र्ण", "बा", "हु", "कं", " ", "यु", "त", "क", "म्"],
    reason: "Inserted the space present in the phrase पूर्णबाहुकं युतकम्.",
  },
  "rooms::अट्टाधारिका": {
    letters: ["अ", "ट्टा", "धा", "रि", "का"],
    reason: "Corrected final मिः to का so letters spell अट्टाधारिका.",
  },
  "accessories::त्रिपादिका": {
    letters: ["त्रि", "पा", "दि", "का"],
    reason: "Removed extra ठ and म् so letters spell त्रिपादिका.",
  },
  "directions::पृष्ठतः": {
    letters: ["पृ", "ष्ठ", "तः"],
    reason: "Corrected पु to पृ so letters spell पृष्ठतः.",
  },
};

const NAME_IMAGE_HINTS: Record<string, string> = {
  शिशु: "images/people/shishuH.png",
  शिशुः: "images/people/shishuH.png",
};

function walkImages(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walkImages(full, acc);
    else acc.push(full);
  }
  return acc;
}

function filenameFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const last = parsed.pathname.split("/").filter(Boolean).pop();
    return last ? decodeURIComponent(last) : null;
  } catch {
    return null;
  }
}

function indexLocalImages(): Map<string, string> {
  const map = new Map<string, string>();
  for (const file of walkImages(imagesRoot)) {
    const rel = `images/${relative(imagesRoot, file).replaceAll("\\", "/")}`;
    const base = file.split("/").pop()!;
    map.set(base.toLowerCase(), rel);
    map.set(base.replace(/\.[^.]+$/, "").toLowerCase(), rel);
  }
  return map;
}

function resolveImage(
  name: string,
  image: string | null,
  index: Map<string, string>,
): string | null {
  if (NAME_IMAGE_HINTS[name] && index.has(NAME_IMAGE_HINTS[name]!.split("/").pop()!.toLowerCase())) {
    return NAME_IMAGE_HINTS[name]!;
  }
  if (!image) return null;
  const filename = filenameFromUrl(image);
  if (!filename) return null;
  return index.get(filename.toLowerCase()) ?? index.get(filename.replace(/\.[^.]+$/, "").toLowerCase()) ?? null;
}

function slugId(category: string, name: string, index: number): string {
  return `${category}-${index}-${name.normalize("NFC")}`;
}

function main(): void {
  const source = JSON.parse(readFileSync(sourcePath, "utf8")) as SourceData;
  const imageIndex = indexLocalImages();
  const report: FixesReport = {
    mismatchesFixed: [],
    imagesMapped: 0,
    imagesPlaceholder: 0,
    duplicates: [],
    notes: [
      "Category ids keep original keys (including historical typos); display labels are corrected.",
      "Remote image hosts are not used at runtime. Unmapped words use an illustrated placeholder.",
      "Exact duplicate names are preserved so the library still contains 705 entries.",
    ],
  };

  const nameLocations = new Map<string, string[]>();
  const categories: LexiconCategory[] = [];
  const words: LexiconWord[] = [];

  for (const [categoryId, entries] of Object.entries(source)) {
    const label = CATEGORY_LABELS[categoryId];
    if (!label) throw new Error(`Missing label for category ${categoryId}`);
    const world = worldForCategory(categoryId);
    const categoryWords: LexiconWord[] = [];

    entries.forEach((entry, index) => {
      const name = entry.name.normalize("NFC");
      let letters = entry.letters.map((letter) => letter.normalize("NFC"));
      const key = `${categoryId}::${name}`;
      const joined = letters.join("");
      if (joined !== name) {
        const fix = LETTER_FIXES[key];
        if (!fix) {
          throw new Error(`Unfixed letter mismatch in ${key}: ${JSON.stringify(letters)} vs ${name}`);
        }
        report.mismatchesFixed.push({
          category: categoryId,
          name,
          before: entry.letters,
          after: fix.letters,
          reason: fix.reason,
        });
        letters = fix.letters;
      }

      const mapped = resolveImage(name, entry.image, imageIndex);
      const image = mapped ?? `images/placeholders/${categoryId}.svg`;
      if (mapped) report.imagesMapped += 1;
      else report.imagesPlaceholder += 1;

      const word: LexiconWord = {
        id: slugId(categoryId, name, index),
        category: categoryId,
        categoryLabel: label,
        name,
        iast: toIast(name),
        letters,
        image,
        audio: null,
      };
      categoryWords.push(word);
      words.push(word);

      const locations = nameLocations.get(name) ?? [];
      locations.push(`${categoryId}[${index}]`);
      nameLocations.set(name, locations);
    });

    categories.push({
      id: categoryId,
      label,
      worldId: world.id,
      words: categoryWords,
    });
  }

  for (const [name, locations] of nameLocations) {
    if (locations.length > 1) {
      report.duplicates.push({ name, locations });
    }
  }

  if (report.mismatchesFixed.length !== 10) {
    throw new Error(`Expected to fix 10 mismatches, fixed ${report.mismatchesFixed.length}`);
  }

  const lexicon: Lexicon = {
    version: 2,
    generatedAt: new Date().toISOString(),
    wordCount: words.length,
    categoryCount: categories.length,
    worlds: WORLDS,
    categories,
    words,
  };

  mkdirSync(join(root, "public/data"), { recursive: true });
  const json = `${JSON.stringify(lexicon, null, 2)}\n`;
  writeFileSync(outLexicon, json);
  writeFileSync(outPublic, json);
  writeFileSync(outReport, `${JSON.stringify(report, null, 2)}\n`);
  console.log(
    `Lexicon built: ${lexicon.wordCount} words, ${lexicon.categoryCount} categories, ${report.imagesMapped} local images, ${report.imagesPlaceholder} placeholders.`,
  );
}

main();
