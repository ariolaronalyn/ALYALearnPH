import { describe, it, expect, vi, beforeEach } from "vitest";
import type { children } from "./db/schema";
import { canAccess } from "./access";

// access.ts's only DB touchpoint is a single db.select().from(users).where(...) lookup of the
// child's parent (for the family_bundle override) — mock it so canAccess() is a pure-logic unit
// test, no real MySQL connection required. vi.hoisted() avoids the hoisting/TDZ trap of vi.mock
// factories closing over module-scope variables.
const { getMockParentRow, setMockParentRow } = vi.hoisted(() => {
  let row: unknown = null;
  return {
    getMockParentRow: () => row,
    setMockParentRow: (r: unknown) => {
      row = r;
    },
  };
});

vi.mock("./db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => Promise.resolve(getMockParentRow() ? [getMockParentRow()] : []),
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
  it("denies story access (Phase 8 not built yet)", async () => {
    const child = baseChild();
    expect(await canAccess(child, { kind: "story", storyId: 1 })).toBe(false);
  });
});
