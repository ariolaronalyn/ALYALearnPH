import { describe, it, expect, vi, beforeEach } from "vitest";
import type { children } from "./db/schema";
import { canAccess } from "./access";

// access.ts makes db.select().from(X).where(...) calls in a fixed order: always the parent
// (family_bundle check) first, then — for story resources only — the story row, then the
// purchase row. setMockParentRow sets a REPEATING default (fine for lesson-kind tests, which
// may call canAccess more than once per test but only ever need the one parent row);
// queueMockResults overrides with a one-shot sequence for the story tests, which need 3
// distinct sequential values. vi.hoisted() avoids the hoisting/TDZ trap of vi.mock factories
// closing over module-scope variables.
const { queueMockResults, nextMockResult, setMockParentRow } = vi.hoisted(() => {
  let defaultParentRow: unknown = null;
  let queue: unknown[] | null = null;
  return {
    setMockParentRow: (r: unknown) => {
      defaultParentRow = r;
      queue = null;
    },
    queueMockResults: (...results: unknown[]) => {
      queue = results;
    },
    nextMockResult: () => {
      if (queue !== null) {
        const item = queue.length > 0 ? queue.shift() : undefined;
        return item !== undefined ? [item] : [];
      }
      return defaultParentRow ? [defaultParentRow] : [];
    },
  };
});

vi.mock("./db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => Promise.resolve(nextMockResult()),
      }),
    }),
  },
}));

type Child = typeof children.$inferSelect;

function baseChild(overrides: Partial<Child> = {}): Child {
  return {
    id: 1,
    parentId: 1,
    name: "Test Kid",
    age: 6,
    avatar: null,
    pin: null,
    dailyLimitMins: 30,
    timeUsedToday: 0,
    lastActiveDate: null,
    streakDays: 0,
    totalStars: 0,
    petId: null,
    plan: "free",
    planStatus: "active",
    planExpiresAt: null,
    planScope: "all",
    planScopeValue: null,
    placementMode: "age",
    createdAt: null,
    archivedAt: null,
    bedtimeModeEnabled: false,
    activitiesSinceRewardClip: 0,
    ...overrides,
  };
}

beforeEach(() => {
  setMockParentRow({ familyPlan: "none", familyPlanExpiresAt: null });
});

describe("canAccess — free plan", () => {
  it("allows levels 1-2 under the daily cap", async () => {
    const child = baseChild({ plan: "free", timeUsedToday: 5 });
    expect(await canAccess(child, { kind: "lesson", subject: "reading", level: 2 })).toBe(true);
  });

  it("blocks level 3+ even under the daily cap", async () => {
    const child = baseChild({ plan: "free", timeUsedToday: 5 });
    expect(await canAccess(child, { kind: "lesson", subject: "reading", level: 3 })).toBe(false);
  });

  it("blocks once the free daily cap (20 min) is reached, even for level 1-2", async () => {
    const child = baseChild({ plan: "free", timeUsedToday: 20 });
    expect(await canAccess(child, { kind: "lesson", subject: "reading", level: 1 })).toBe(false);
  });
});

describe("canAccess — paid plans", () => {
  it("grants all levels for an active all-scope plan", async () => {
    const child = baseChild({ plan: "monthly", planStatus: "active", planScope: "all" });
    expect(await canAccess(child, { kind: "lesson", subject: "math", level: 7 })).toBe(true);
  });

  it("falls back to free-tier behavior when the plan has expired", async () => {
    const child = baseChild({
      plan: "monthly",
      planStatus: "active",
      planExpiresAt: new Date(Date.now() - 86_400_000), // yesterday
      timeUsedToday: 5,
    });
    expect(await canAccess(child, { kind: "lesson", subject: "math", level: 3 })).toBe(false);
    expect(await canAccess(child, { kind: "lesson", subject: "math", level: 2 })).toBe(true);
  });

  it("falls back to free-tier behavior when planStatus is not active", async () => {
    const child = baseChild({ plan: "monthly", planStatus: "cancelled", timeUsedToday: 5 });
    expect(await canAccess(child, { kind: "lesson", subject: "math", level: 3 })).toBe(false);
  });

  it("restricts a subject-scoped plan to its one subject", async () => {
    const child = baseChild({ plan: "monthly", planStatus: "active", planScope: "subject", planScopeValue: "math" });
    expect(await canAccess(child, { kind: "lesson", subject: "math", level: 5 })).toBe(true);
    expect(await canAccess(child, { kind: "lesson", subject: "reading", level: 5 })).toBe(false);
  });

  it("restricts an age_group-scoped plan to its level band", async () => {
    const child = baseChild({ plan: "monthly", planStatus: "active", planScope: "age_group", planScopeValue: "2-5" });
    expect(await canAccess(child, { kind: "lesson", subject: "reading", level: 3 })).toBe(true);
    expect(await canAccess(child, { kind: "lesson", subject: "reading", level: 4 })).toBe(false);
  });
});

describe("canAccess — family_bundle override", () => {
  it("grants everything regardless of the child's own plan when the parent has an active family_bundle", async () => {
    setMockParentRow({ familyPlan: "family_bundle", familyPlanExpiresAt: null });
    const child = baseChild({ plan: "free", timeUsedToday: 999 });
    expect(await canAccess(child, { kind: "lesson", subject: "writing", level: 7 })).toBe(true);
  });

  it("ignores an expired family_bundle", async () => {
    setMockParentRow({ familyPlan: "family_bundle", familyPlanExpiresAt: new Date(Date.now() - 86_400_000) });
    const child = baseChild({ plan: "free", timeUsedToday: 5 });
    expect(await canAccess(child, { kind: "lesson", subject: "writing", level: 3 })).toBe(false);
  });
});

describe("canAccess — stories", () => {
  const noFamilyBundle = { familyPlan: "none", familyPlanExpiresAt: null };

  it("grants access to a free-tier story with no purchase needed", async () => {
    queueMockResults(noFamilyBundle, { id: 1, isFreeTier: true }, undefined);
    const child = baseChild();
    expect(await canAccess(child, { kind: "story", storyId: 1 })).toBe(true);
  });

  it("denies a paid story with no matching purchase", async () => {
    queueMockResults(noFamilyBundle, { id: 2, isFreeTier: false }, undefined);
    const child = baseChild();
    expect(await canAccess(child, { kind: "story", storyId: 2 })).toBe(false);
  });

  it("grants a paid story once that specific story is purchased (family-wide by parentId)", async () => {
    queueMockResults(noFamilyBundle, { id: 2, isFreeTier: false }, { id: 1, parentId: 1, storyId: 2, packType: "single" });
    const child = baseChild({ parentId: 1 });
    expect(await canAccess(child, { kind: "story", storyId: 2 })).toBe(true);
  });

  it("a library pack purchase unlocks every story", async () => {
    queueMockResults(noFamilyBundle, { id: 3, isFreeTier: false }, { id: 1, parentId: 1, storyId: null, packType: "library" });
    const child = baseChild({ parentId: 1 });
    expect(await canAccess(child, { kind: "story", storyId: 3 })).toBe(true);
  });

  it("denies access to a story that doesn't exist", async () => {
    queueMockResults(noFamilyBundle, undefined);
    const child = baseChild();
    expect(await canAccess(child, { kind: "story", storyId: 999 })).toBe(false);
  });
});
