import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { children, sessionsLog } from "@/lib/db/schema";
import { requireParentSession } from "@/lib/requireParent";

// BP Screen 16 "Parent memory card" — "You just spent 12 minutes with Sofia tonight." A plain
// text summary (not a generated shareable image like the mastery certificate) reading the
// sessions_log rows bedtime completions write.
export async function GET() {
  const parent = await requireParentSession();
  if (!parent) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Parent login required." } }, { status: 401 });
  }

  const myChildren = await db.select().from(children).where(eq(children.parentId, parent.parentId));
  const nameById = new Map(myChildren.map((c) => [c.id, c.name]));

  const cards: { childName: string; minutesSpent: number; sessionDate: string }[] = [];
  for (const child of myChildren) {
    const sessions = await db
      .select()
      .from(sessionsLog)
      .where(eq(sessionsLog.childId, child.id))
      .orderBy(desc(sessionsLog.sessionDate))
      .limit(3);
    for (const s of sessions) {
      cards.push({
        childName: nameById.get(s.childId) ?? "your child",
        minutesSpent: s.minutesSpent ?? 0,
        sessionDate: s.sessionDate ? new Date(s.sessionDate).toISOString() : "",
      });
    }
  }

  cards.sort((a, b) => (a.sessionDate < b.sessionDate ? 1 : -1));

  return NextResponse.json({ cards: cards.slice(0, 5) });
}
