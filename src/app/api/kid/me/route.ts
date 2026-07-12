import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { children, users } from "@/lib/db/schema";
import { requireKidSession } from "@/lib/requireKid";
import { isMasteryEligible } from "@/lib/mastery";
import { getPet } from "@/lib/pet";
import { rolloverDayIfNeeded, getOrAssignTodayMission } from "@/lib/streakAndMissions";

const SUBJECTS = ["reading", "math", "writing"] as const;

// manual §5.3 — every kid API handler resolves the child from kid_session and verifies the
// parent_id chain; it never trusts a childId from the request body/query.
export async function GET() {
  const child = await requireKidSession();
  if (!child) {
    return NextResponse.json({ error: { code: "NO_SESSION", message: "No kid session." } }, { status: 401 });
  }

  // Phase 7 — the dashboard load is itself "first activity of the day" for a child who hasn't
  // touched a worksheet yet; re-fetch afterward so streakDays/timeUsedToday reflect any rollover.
  await rolloverDayIfNeeded(child.id);
  const [current] = await db.select().from(children).where(eq(children.id, child.id));

  const [parent] = await db.select().from(users).where(eq(users.id, child.parentId));
  const pet = await getPet(child.id);
  const todayMission = await getOrAssignTodayMission(child.id);

  const masteryEligible: Record<string, boolean> = {};
  for (const subject of SUBJECTS) {
    masteryEligible[subject] = await isMasteryEligible(child, subject);
  }

  return NextResponse.json({
    id: current.id,
    name: current.name,
    avatar: current.avatar,
    plan: current.plan,
    planStatus: current.planStatus,
    totalStars: current.totalStars,
    streakDays: current.streakDays,
    dailyLimitMins: current.dailyLimitMins,
    timeUsedToday: current.timeUsedToday,
    languagePref: parent?.languagePref ?? "fil",
    masteryEligible,
    pet,
    todayMission,
    bedtimeModeEnabled: current.bedtimeModeEnabled,
  });
}
