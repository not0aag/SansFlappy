import { describe, expect, it } from "vitest";
import { aabbOverlap, birdHitbox, circleOverlap, circleRectOverlap } from "../src/game/collision";

describe("collision", () => {
  it("detects overlapping rectangles", () => {
    expect(aabbOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 9, y: 9, w: 4, h: 4 })).toBe(true);
    expect(aabbOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 11, y: 0, w: 4, h: 4 })).toBe(false);
  });

  it("detects circle-rectangle hits against temple pillars", () => {
    const bird = birdHitbox(100, 100, 54, 40);
    expect(circleRectOverlap(bird, { x: 110, y: 0, w: 70, h: 130 })).toBe(true);
    expect(circleRectOverlap(bird, { x: 200, y: 0, w: 70, h: 90 })).toBe(false);
  });

  it("detects orb collection", () => {
    expect(circleOverlap({ x: 0, y: 0, r: 10 }, { x: 15, y: 0, r: 6 })).toBe(true);
    expect(circleOverlap({ x: 0, y: 0, r: 10 }, { x: 20, y: 0, r: 6 })).toBe(false);
  });
});
