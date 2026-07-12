import { type Rng, pick, sample } from "./rng";

export type TraceItemKind = "letter" | "lowercase" | "number" | "name" | "shape";
export type TraceItem = { char: string; kind: TraceItemKind };

function letterRange(start: string, end: string): string[] {
  const out: string[] = [];
  for (let c = start.charCodeAt(0); c <= end.charCodeAt(0); c++) out.push(String.fromCharCode(c));
  return out;
}

function numberRange(min: number, max: number): string[] {
  const out: string[] = [];
  for (let n = min; n <= max; n++) out.push(String(n));
  return out;
}

function sampleWithRepeats(rng: Rng, pool: string[], count: number): string[] {
  if (count <= pool.length) return sample(rng, pool, count);
  return Array.from({ length: count }, () => pick(rng, pool));
}

// Resolves the finite set of `characters` spec strings actually present in the seeded trace
// templates (manual §12 / seed_content.json) into concrete items for a trace session.
export function resolveTraceItems(spec: string, opts: { count: number; rng: Rng; childName: string }): TraceItem[] {
  const { count, rng, childName } = opts;

  if (spec === "child_name") {
    // "one letter at a time, then whole name" [BP Screen 15]
    const letters = Array.from(new Set(childName.toUpperCase().replace(/[^A-Z]/g, "").split("")));
    const letterCount = Math.max(0, count - 1);
    const chosenLetters = sampleWithRepeats(rng, letters.length > 0 ? letters : ["A"], letterCount);
    return [...chosenLetters.map((char) => ({ char, kind: "letter" as const })), { char: childName, kind: "name" as const }];
  }

  if (spec === "A-M uppercase") return sampleWithRepeats(rng, letterRange("A", "M"), count).map((char) => ({ char, kind: "letter" }));
  if (spec === "N-Z uppercase") return sampleWithRepeats(rng, letterRange("N", "Z"), count).map((char) => ({ char, kind: "letter" }));
  if (spec === "a-m lowercase")
    return sampleWithRepeats(rng, letterRange("A", "M"), count).map((char) => ({ char: char.toLowerCase(), kind: "lowercase" }));

  if (spec === "0-9") return sampleWithRepeats(rng, numberRange(0, 9), count).map((char) => ({ char, kind: "number" }));
  if (spec === "10-20") return sampleWithRepeats(rng, numberRange(10, 20), count).map((char) => ({ char, kind: "number" }));
  if (spec === "0-20") return sampleWithRepeats(rng, numberRange(0, 20), count).map((char) => ({ char, kind: "number" }));

  if (spec === "vertical & horizontal lines")
    return sampleWithRepeats(rng, ["vertical_line", "horizontal_line"], count).map((char) => ({ char, kind: "shape" }));
  if (spec === "curves & circles") return sampleWithRepeats(rng, ["curve", "circle"], count).map((char) => ({ char, kind: "shape" }));
  if (spec === "zigzag & waves") return sampleWithRepeats(rng, ["zigzag", "wave"], count).map((char) => ({ char, kind: "shape" }));
  if (spec === "circle, square, triangle, star")
    return sampleWithRepeats(rng, ["circle", "square", "triangle", "star"], count).map((char) => ({ char, kind: "shape" }));

  throw new Error(`traceCharacters: unhandled spec "${spec}"`);
}
