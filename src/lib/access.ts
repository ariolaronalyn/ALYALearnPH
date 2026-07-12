import { eq } from "drizzle-orm";
import { db } from "./db";
import { children, users } from "./db/schema";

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

// manual §6.4 — THE access-check function (single source of truth). Call in EVERY kid-mode API.
export async function canAccess(child: Child, resource: Resource): Promise<boolean> {
  const [parent] = await db.select().from(users).where(eq(users.id, child.parentId));
  if (parent?.familyPlan === "family_bundle" && notExpired(parent.familyPlanExpiresAt)) {
    return true;
  }

  if (resource.kind === "story") {
    // Stories/story_purchases aren't built until Phase 8 — not exercised by Phase 4, kept
    // faithful to §6.4's shape for when Phase 8 wires it in.
    return false;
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
