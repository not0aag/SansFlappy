import { describe, expect, it } from "vitest";
import { describeAkshara, similarAksharas, splitAkshara } from "../src/data/akshara";
import { mulberry32 } from "../src/core/rng";

describe("akshara helpers", () => {
  it("splits consonant and mātrā", () => {
    const parts = splitAkshara("मे");
    expect(parts.consonants).toEqual(["म"]);
    expect(parts.matra).toBe("े");
    expect(describeAkshara("म्")).toContain("virāma");
  });

  it("builds visually similar distractors", () => {
    const distractors = similarAksharas("ब", 2, mulberry32(7));
    expect(distractors).toHaveLength(2);
    expect(distractors.every((item) => item !== "ब")).toBe(true);
  });
});
