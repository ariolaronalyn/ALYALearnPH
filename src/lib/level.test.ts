import { describe, it, expect } from "vitest";
import { computeAgeLevel, LEVEL_NAMES } from "./level";

describe("computeAgeLevel", () => {
  it.each([
    [2, 1],
    [3, 1],
    [4, 2],
    [5, 3],
    [6, 4],
    [7, 5],
    [8, 6],
    [9, 6],
    [10, 7],
    [12, 7],
  ])("age %i -> level %i", (age, expected) => {
    expect(computeAgeLevel(age)).toBe(expected);
  });
});

describe("LEVEL_NAMES", () => {
  it("is 1-indexed so LEVEL_NAMES[level] works directly for every level computeAgeLevel returns", () => {
    for (let age = 2; age <= 12; age++) {
      const level = computeAgeLevel(age);
      expect(LEVEL_NAMES[level]).toBeTruthy();
    }
  });

  it("matches the manual's Seedling..Crown sequence", () => {
    expect(LEVEL_NAMES).toEqual(["", "Seedling", "Sprout", "Bloom", "Branch", "Trunk", "Canopy", "Crown"]);
  });
});
