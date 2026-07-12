import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { requireKidSession } from "@/lib/requireKid";
import { isMasteryEligible } from "@/lib/mastery";

const SUBJECTS = ["reading", "math", "writing"] as const;

// manual §5.3 — every kid API handler resolves the child from kid_session and verifies the
// parent_id chain; it never trusts a childId from the request body/query.
export async function GET() {
  const child = await requireKidSession();
  if (!child) {
    return NextResponse.json({ error: { code: "NO_SESSION", message: "No kid session." } }, { status: 401 });
  }

  const [parent] = await db.select().from(users).where(eq(users.id, child.parentId));

  const masteryEligible: Record<string, boolean> = {};
  for (const subject of SUBJECTS) {
    masteryEligible[subject] = await isMasteryEligible(child, subject);
  }

  return NextResponse.json({
    id: child.id,
    name: child.name,
    avatar: child.avatar,
    plan: child.plan,
    planStatus: child.planStatus,
    totalStars: child.totalStars,
    streakDays: child.streakDays,
    dailyLimitMins: child.dailyLimitMins,
    timeUsedToday: child.timeUsedToday,
    languagePref: parent?.languagePref ?? "fil",
    masteryEligible,
  });
}
