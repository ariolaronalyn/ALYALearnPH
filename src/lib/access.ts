import { and, eq, or } from "drizzle-orm";
import { db } from "./db";
import { children, stories, storyPurchases, users } from "./db/schema";

type Child = typeof children.$inferSelect;

export type Resource =
  | { kind: "lesson"; subject: "reading" | "math" | "writing"; level: number }
  | { kind: "story"; storyId: number };

const FREE_TIER_DAILY_CAP_MINS = 20; // Blueprint §6.1 Free plan: "20 min/day cap" — distinct
// from children.dailyLimitMins, which is a parent-configured screen-time control on any plan.

function notExpired(expiresAt: Date | null): boolean {
  return !expiresAt || expiresAt.getTime() > Date.now();
}

function activePlan(child: Child): boolean {
  return child.planStatus === "active" && notExpired(child.planExpiresAt);
}

function underDailyCap(child: Child): boolean {
  return child.timeUsedToday < FREE_TIER_DAILY_CAP_MINS;
}

// Age-group plan values partition levels 1-7 into three non-overlapping bands (Blueprint's
// age bands textually overlap at boundaries; levels don't need to for this to be well-defined).
function levelInAgeBand(level: number, ageGroupValue: string | null): boolean {
  if (ageGroupValue === "2-5") return level <= 3;
  if (ageGroupValue === "5-9") return level >= 4 && level <= 6;
  if (ageGroupValue === "9-12") return level === 7;
  return false;
}

// Standalone (not gated behind a specific child) since story access never actually varies by
// child — it's a function of the parent (family_bundle, story_purchases by parentId). Used
// directly by the parent-facing Story Store (no single "child" in context there) and by
// canAccess()'s story branch below.
export async function isStoryUnlocked(parentId: number, storyId: number): Promise<boolean> {
  const [parent] = await db.select().from(users).where(eq(users.id, parentId));
  if (parent?.familyPlan === "family_bundle" && notExpired(parent.familyPlanExpiresAt)) {
    return true;
  }

  const [story] = await db.select().from(stories).where(eq(stories.id, storyId));
  if (!story) return false;
  if (story.isFreeTier) return true;

  // BP §3.7 — story purchases are FAMILY-WIDE (by parentId, not childId). A 'library'
  // pack_type row unlocks everything; otherwise a purchase must name this specific story.
  const [purchase] = await db
    .select()
    .from(storyPurchases)
    .where(and(eq(storyPurchases.parentId, parentId), or(eq(storyPurchases.storyId, storyId), eq(storyPurchases.packType, "library"))));
  return !!purchase;
}

// manual §6.4 — THE access-check function (single source of truth). Call in EVERY kid-mode API.
export async function canAccess(child: Child, resource: Resource): Promise<boolean> {
  if (resource.kind === "story") {
    return isStoryUnlocked(child.parentId, resource.storyId);
  }

  const [parent] = await db.select().from(users).where(eq(users.id, child.parentId));
  if (parent?.familyPlan === "family_bundle" && notExpired(parent.familyPlanExpiresAt)) {
    return true;
  }

  // resource.kind === "lesson"
  if (child.plan === "free") {
    return resource.level <= 2 && underDailyCap(child);
  }
  if (!activePlan(child)) {
    return resource.level <= 2 && underDailyCap(child); // freeTierFallback
  }
  if (child.planScope === "subject") return resource.subject === child.planScopeValue;
  if (child.planScope === "age_group") return levelInAgeBand(resource.level, child.planScopeValue);
  return true;
}
