import { describe, it, expect } from "vitest";
import { buildGuideIndex, computeTraceAccuracy, hasInkNearby, pointsToGrid } from "./traceScoring";

const SIZE = 20;

// A guide that's just a horizontal line of ink across y=10, x=0..19.
function horizontalLineGuide() {
  return buildGuideIndex(
    (x, y) => (y === 10 ? 255 : 0),
    SIZE,
    2,
    80
  );
}

describe("hasInkNearby", () => {
  it("finds ink within tolerance", () => {
    const ink = new Uint8Array(SIZE * SIZE);
    ink[10 * SIZE + 10] = 1;
    expect(hasInkNearby(ink, 11, 10, 2, SIZE)).toBe(true);
  });

  it("returns false when nothing is within tolerance", () => {
    const ink = new Uint8Array(SIZE * SIZE);
    ink[10 * SIZE + 10] = 1;
    expect(hasInkNearby(ink, 0, 0, 2, SIZE)).toBe(false);
  });
});

describe("pointsToGrid", () => {
  it("marks rounded point positions and drops out-of-bounds points", () => {
    const grid = pointsToGrid([{ x: 5.4, y: 5.6 }, { x: -1, y: 5 }, { x: 100, y: 5 }], SIZE);
    expect(grid[6 * SIZE + 5]).toBe(1);
    expect(grid.reduce((a, b) => a + b, 0)).toBe(1); // the two out-of-bounds points were dropped
  });
});

describe("computeTraceAccuracy", () => {
  it("scores 0 for no traced points", () => {
    const guide = horizontalLineGuide();
    const accuracy = computeTraceAccuracy({
      tracedPoints: [],
      guideInk: guide.ink,
      guideSamples: guide.samples,
      tolerancePx: 3,
      size: SIZE,
    });
    expect(accuracy).toBe(0);
  });

  it("scores near 100 when the traced stroke follows the guide exactly", () => {
    const guide = horizontalLineGuide();
    const tracedPoints = Array.from({ length: SIZE }, (_, x) => ({ x, y: 10 }));
    const accuracy = computeTraceAccuracy({
      tracedPoints,
      guideInk: guide.ink,
      guideSamples: guide.samples,
      tolerancePx: 3,
      size: SIZE,
    });
    expect(accuracy).toBe(100);
  });

  it("scores low when the traced stroke is far from the guide", () => {
    const guide = horizontalLineGuide();
    const tracedPoints = Array.from({ length: SIZE }, (_, x) => ({ x, y: 0 })); // far from y=10
    const accuracy = computeTraceAccuracy({
      tracedPoints,
      guideInk: guide.ink,
      guideSamples: guide.samples,
      tolerancePx: 3,
      size: SIZE,
    });
    expect(accuracy).toBe(0);
  });

  it("scores partial credit for a stroke covering only half the guide", () => {
    const guide = horizontalLineGuide();
    const tracedPoints = Array.from({ length: SIZE / 2 }, (_, x) => ({ x, y: 10 }));
    const accuracy = computeTraceAccuracy({
      tracedPoints,
      guideInk: guide.ink,
      guideSamples: guide.samples,
      tolerancePx: 3,
      size: SIZE,
    });
    expect(accuracy).toBeGreaterThan(0);
    expect(accuracy).toBeLessThan(100);
  });
});
