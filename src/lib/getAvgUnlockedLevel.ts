import { eq, max } from "drizzle-orm";
import { db } from "./db";
import { progress } from "./db/schema";

// UI Manual §2 — uiModeFor(child) reads the child's AVERAGE unlocked level across subjects.
// Every child gets a progress row per subject at creation (applyPlacement, src/lib/placement.ts),
// so all three subjects are guaranteed to have at least one row here.
export async function getAvgUnlockedLevel(childId: number): Promise<number> {
  const rows = await db
    .select({ subject: progress.subject, maxLevel: max(progress.level) })
    .from(progress)
    .where(eq(progress.childId, childId))
    .groupBy(progress.subject);

  const total = rows.reduce((sum, r) => sum + Number(r.maxLevel), 0);
  return total / rows.length;
}
