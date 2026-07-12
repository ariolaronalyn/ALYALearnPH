import { and, eq } from "drizzle-orm";
import { db } from "./db";
import { badges } from "./db/schema";
import { badgeCatalog } from "@/content/badgeCatalog";

// Awards a badge from the static catalog (loaded since Phase 4, unused until now) if the child
// doesn't already have it — badges has no unique constraint on (child_id, badge_code), so
// uniqueness is enforced at the application level, same pattern as other idempotent seeds/checks.
export async function awardBadgeIfNew(childId: number, badgeCode: string): Promise<boolean> {
  const catalogEntry = badgeCatalog.find((b) => b.badge_code === badgeCode);
  if (!catalogEntry) return false;

  const [existing] = await db
    .select()
    .from(badges)
    .where(and(eq(badges.childId, childId), eq(badges.badgeCode, badgeCode)));
  if (existing) return false;

  await db.insert(badges).values({
    childId,
    badgeCode: catalogEntry.badge_code,
    badgeName: catalogEntry.name_en,
    badgeIcon: catalogEntry.icon,
  });
  return true;
}
