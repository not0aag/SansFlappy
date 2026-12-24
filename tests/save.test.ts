import { describe, expect, it } from "vitest";
import { defaultSave, migrateSave, recordWord } from "../src/progress/save";

describe("save and migration", () => {
  it("returns defaults for empty or invalid data", () => {
    expect(migrateSave(null).version).toBe(2);
    expect(migrateSave({ version: 99 }).unlockedWorlds).toEqual(["living"]);
  });

  it("migrates a v1 payload onto the current shape", () => {
    const migrated = migrateSave({
      version: 1,
      collected: { a: { stars: 1, completions: 1, mistakes: 0, lastSeen: 1 } },
      stats: { flights: 3 },
    });
    expect(migrated.version).toBe(2);
    expect(migrated.stats.flights).toBe(3);
    expect(migrated.stats.words).toBe(0);
    expect(migrated.settings.speech).toBe(false);
  });

  it("records a collected word", () => {
    const next = recordWord(defaultSave(), "animals-0-केसरः", 2, 0);
    expect(next.collected["animals-0-केसरः"]?.stars).toBe(2);
    expect(next.stats.words).toBe(1);
  });
});
