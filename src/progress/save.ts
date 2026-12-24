import type { SkinId } from "../data/categories";

export const SAVE_KEY = "sabda-yatra-save-v2";
export const SAVE_VERSION = 2;

export interface WordProgress {
  stars: number;
  completions: number;
  mistakes: number;
  lastSeen: number;
}

export interface SettingsState {
  music: number;
  sfx: number;
  reducedMotion: boolean;
  speech: boolean;
  colorblind: boolean;
}

export interface LeaderboardEntry {
  mode: string;
  score: number;
  words: number;
  at: number;
}

export interface SaveData {
  version: number;
  collected: Record<string, WordProgress>;
  unlockedWorlds: string[];
  unlockedSkins: SkinId[];
  selectedSkin: SkinId;
  stats: {
    flights: number;
    words: number;
    letters: number;
    bestEndless: number;
    bestDaily: number;
  };
  settings: SettingsState;
  leaderboard: LeaderboardEntry[];
  achievements: string[];
  lastDaily: string | null;
}

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    collected: {},
    unlockedWorlds: ["living"],
    unlockedSkins: ["default"],
    selectedSkin: "default",
    stats: { flights: 0, words: 0, letters: 0, bestEndless: 0, bestDaily: 0 },
    settings: {
      music: 0.45,
      sfx: 0.7,
      reducedMotion: false,
      speech: false,
      colorblind: false,
    },
    leaderboard: [],
    achievements: [],
    lastDaily: null,
  };
}

export function migrateSave(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== "object") return base;
  const data = raw as Partial<SaveData> & { version?: number };
  if (data.version !== SAVE_VERSION && data.version !== 1) {
    return base;
  }
  return {
    ...base,
    ...data,
    version: SAVE_VERSION,
    collected: data.collected ?? {},
    unlockedWorlds: data.unlockedWorlds?.length ? data.unlockedWorlds : base.unlockedWorlds,
    unlockedSkins: data.unlockedSkins?.length ? data.unlockedSkins : base.unlockedSkins,
    selectedSkin: data.selectedSkin ?? "default",
    stats: { ...base.stats, ...data.stats },
    settings: { ...base.settings, ...data.settings },
    leaderboard: Array.isArray(data.leaderboard) ? data.leaderboard.slice(0, 20) : [],
    achievements: Array.isArray(data.achievements) ? data.achievements : [],
    lastDaily: data.lastDaily ?? null,
  };
}

export function loadSave(storage: Pick<Storage, "getItem"> = localStorage): SaveData {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    return migrateSave(JSON.parse(raw) as unknown);
  } catch {
    return defaultSave();
  }
}

export function writeSave(data: SaveData, storage: Pick<Storage, "setItem"> = localStorage): void {
  storage.setItem(SAVE_KEY, JSON.stringify(data));
}

export function recordWord(
  save: SaveData,
  wordId: string,
  stars: number,
  mistakes: number,
): SaveData {
  const prev = save.collected[wordId];
  const completions = (prev?.completions ?? 0) + 1;
  const nextStars = Math.max(prev?.stars ?? 0, stars);
  return {
    ...save,
    collected: {
      ...save.collected,
      [wordId]: {
        stars: nextStars,
        completions,
        mistakes: (prev?.mistakes ?? 0) + mistakes,
        lastSeen: Date.now(),
      },
    },
    stats: {
      ...save.stats,
      words: save.stats.words + 1,
    },
  };
}

export function pushLeaderboard(save: SaveData, entry: LeaderboardEntry): SaveData {
  const leaderboard = [...save.leaderboard, entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 12);
  return { ...save, leaderboard };
}
