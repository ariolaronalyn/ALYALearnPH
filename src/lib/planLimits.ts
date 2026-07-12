import { and, eq, isNull } from "drizzle-orm";
import { db } from "./db";
import { children, users } from "./db/schema";

// manual §6.2's literal error: { error: { code: 'PLAN_LIMIT', message: 'Free plan allows 1 child' } }
export async function getMaxChildrenForParent(parentId: number): Promise<number> {
  const [parent] = await db.select().from(users).where(eq(users.id, parentId));
  if (parent?.familyPlan === "family_bundle") {
    if (!parent.familyPlanExpiresAt || parent.familyPlanExpiresAt.getTime() > Date.now()) {
      return 3;
    }
  }

  const kids = await db
    .select()
    .from(children)
    .where(and(eq(children.parentId, parentId), isNull(children.archivedAt)));

  const hasActivePaidChild = kids.some(
    (c) =>
      c.plan !== "free" &&
      c.planStatus === "active" &&
      (!c.planExpiresAt || c.planExpiresAt.getTime() > Date.now())
  );

  return hasActivePaidChild ? 3 : 1;
}
