import { describe, expect, it } from "vitest";
import { collectLetter, completeWord, createScore, masteryStars } from "../src/game/scoring";

describe("scoring", () => {
  it("awards letters and completed words", () => {
    let score = createScore();
    score = collectLetter(score);
    score = collectLetter(score);
    expect(score.letters).toBe(2);
    expect(score.score).toBeGreaterThan(20);
    score = completeWord(score);
    expect(score.words).toBe(1);
    expect(score.score).toBeGreaterThan(70);
  });

  it("grades mastery stars", () => {
    expect(masteryStars(0, 0)).toBe(0);
    expect(masteryStars(1, 2)).toBe(1);
    expect(masteryStars(2, 1)).toBe(2);
    expect(masteryStars(3, 0)).toBe(3);
  });
});
