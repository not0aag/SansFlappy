import { describe, expect, it } from "vitest";
import { dailySeed, hashString, mulberry32 } from "../src/core/rng";
import type { LexiconWord } from "../src/data/schema";
import { dailyChallenge } from "../src/progress/daily";

const words: LexiconWord[] = Array.from({ length: 20 }, (_, i) => ({
  id: `w${i}`,
  category: "animals",
  categoryLabel: { en: "Animals", sa: "पशवः" },
  name: `शब्द${i}`,
  iast: `śabda${i}`,
  letters: ["श"],
  image: null,
  audio: null,
}));

describe("seeded daily challenge", () => {
  it("returns the same eight words for the same date", () => {
    const a = dailyChallenge(words, "2026-12-24", 8).map((word) => word.id);
    const b = dailyChallenge(words, "2026-12-24", 8).map((word) => word.id);
    const c = dailyChallenge(words, "2026-12-25", 8).map((word) => word.id);
    expect(a).toEqual(b);
    expect(a).toHaveLength(8);
    expect(a).not.toEqual(c);
  });

  it("builds a stable UTC date key", () => {
    expect(dailySeed(new Date("2026-12-24T23:00:00Z"))).toBe("2026-12-24");
  });

  it("repeats a mulberry sequence for one seed", () => {
    const rngA = mulberry32(hashString("sabda"));
    const rngB = mulberry32(hashString("sabda"));
    expect([rngA(), rngA(), rngA()]).toEqual([rngB(), rngB(), rngB()]);
  });
});
