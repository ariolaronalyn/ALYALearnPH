// manual §12 — pure scoring math, separated from TraceCanvas's DOM/canvas-rendering concerns
// so the algorithm itself is unit-testable against synthetic fixture strokes.
export type Point = { x: number; y: number };

export function hasInkNearby(ink: Uint8Array, x: number, y: number, tolerance: number, size: number): boolean {
  const x0 = Math.max(0, Math.floor(x - tolerance));
  const x1 = Math.min(size - 1, Math.ceil(x + tolerance));
  const y0 = Math.max(0, Math.floor(y - tolerance));
  const y1 = Math.min(size - 1, Math.ceil(y + tolerance));
  const toleranceSq = tolerance * tolerance;
  for (let yy = y0; yy <= y1; yy++) {
    for (let xx = x0; xx <= x1; xx++) {
      if (ink[yy * size + xx] && (xx - x) ** 2 + (yy - y) ** 2 <= toleranceSq) return true;
    }
  }
  return false;
}

export function pointsToGrid(points: Point[], size: number): Uint8Array {
  const grid = new Uint8Array(size * size);
  for (const p of points) {
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    if (x >= 0 && x < size && y >= 0 && y < size) grid[y * size + x] = 1;
  }
  return grid;
}

export function buildGuideIndex(
  getAlpha: (x: number, y: number) => number,
  size: number,
  stride: number,
  threshold: number
): { ink: Uint8Array; samples: Point[] } {
  const ink = new Uint8Array(size * size);
  const samples: Point[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (getAlpha(x, y) > threshold) {
        ink[y * size + x] = 1;
        if (x % stride === 0 && y % stride === 0) samples.push({ x, y });
      }
    }
  }
  return { ink, samples };
}

// accuracy = pctPointsWithinTolerance * coverageFactor * 100 (manual §12's exact formula).
export function computeTraceAccuracy(params: {
  tracedPoints: Point[];
  guideInk: Uint8Array;
  guideSamples: Point[];
  tolerancePx: number;
  size: number;
}): number {
  const { tracedPoints, guideInk, guideSamples, tolerancePx, size } = params;
  if (tracedPoints.length === 0) return 0;

  const withinCount = tracedPoints.filter((p) => hasInkNearby(guideInk, p.x, p.y, tolerancePx, size)).length;
  const pctWithinTolerance = withinCount / tracedPoints.length;

  const tracedGrid = pointsToGrid(tracedPoints, size);
  const coveredCount = guideSamples.filter((s) => hasInkNearby(tracedGrid, s.x, s.y, tolerancePx, size)).length;
  const coverageFactor = guideSamples.length > 0 ? coveredCount / guideSamples.length : 0;

  return Math.round(pctWithinTolerance * coverageFactor * 100);
}
