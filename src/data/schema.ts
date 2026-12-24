export interface CategoryLabel {
  en: string;
  sa: string;
}

export interface LexiconWord {
  id: string;
  category: string;
  categoryLabel: CategoryLabel;
  name: string;
  iast: string;
  letters: string[];
  image: string | null;
  audio: string | null;
}

export interface LexiconCategory {
  id: string;
  label: CategoryLabel;
  worldId: string;
  words: LexiconWord[];
}

export interface WorldDef {
  id: string;
  name: { en: string; sa: string };
  blurb: string;
  categories: string[];
  palette: {
    skyTop: string;
    skyBottom: string;
    ground: string;
    accent: string;
    pillar: string;
    mist: string;
  };
}

export interface Lexicon {
  version: number;
  generatedAt: string;
  wordCount: number;
  categoryCount: number;
  worlds: WorldDef[];
  categories: LexiconCategory[];
  words: LexiconWord[];
}

export interface SourceWord {
  name: string;
  letters: string[];
  image: string | null;
  sound: string | null;
}

export type SourceData = Record<string, SourceWord[]>;

export interface FixRecord {
  category: string;
  name: string;
  before: string[];
  after: string[];
  reason: string;
}

export interface FixesReport {
  mismatchesFixed: FixRecord[];
  imagesMapped: number;
  imagesPlaceholder: number;
  duplicates: Array<{ name: string; locations: string[] }>;
  notes: string[];
}
