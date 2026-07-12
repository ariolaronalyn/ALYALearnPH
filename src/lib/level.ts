// Blueprint §1.2 age→level mapping (Seedling..Crown = levels 1..7), as cumulative breakpoints.
export function computeAgeLevel(age: number): number {
  if (age <= 3) return 1; // Seedling 2-3
  if (age <= 4) return 2; // Sprout 3-4
  if (age <= 5) return 3; // Bloom 4-5
  if (age <= 6) return 4; // Branch 5-6
  if (age <= 7) return 5; // Trunk 6-7
  if (age <= 9) return 6; // Canopy 7-9
  return 7; // Crown 9-12
}

// manual §22.1 — 1-indexed; index 0 is an unused placeholder so LEVEL_NAMES[level] works directly.
export const LEVEL_NAMES = ["", "Seedling", "Sprout", "Bloom", "Branch", "Trunk", "Canopy", "Crown"];
