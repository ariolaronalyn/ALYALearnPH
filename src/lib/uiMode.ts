// UI Manual §2 — mode is derived from the child's average unlocked level, never raw age.
export type UiMode = "playroom" | "adventure" | "quest";

export function uiModeFor(avgLevel: number): UiMode {
  if (avgLevel <= 2) return "playroom"; // Seedling–Sprout (~2–4)
  if (avgLevel <= 4) return "adventure"; // Bloom–Branch (~4–6)
  return "quest"; // Trunk–Crown (~6–12)
}
