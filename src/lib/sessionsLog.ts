import { and, eq } from "drizzle-orm";
import { db } from "./db";
import { sessionsLog } from "./db/schema";
import { manilaToday } from "./manilaDate";

type Executor = Pick<typeof db, "select" | "insert" | "update">;

export type DailyActivityDelta = {
  minutesSpent?: number;
  worksheetsDone?: number;
  starsEarned?: number;
  missionCompleted?: boolean;
};

// PM §14 — "Weekly chart: Recharts BarChart over sessions_log grouped by day." sessions_log has
// existed since Phase 1 but nothing wrote to it until Phase 8's bedtime-complete route did a
// blind insert per story. That undercounts (a child can have >1 activity/day) and would double-
// count a day across two different rows — this upserts today's single Manila-date row instead,
// which is what the weekly/streak views actually need.
export async function recordDailyActivity(childId: number, delta: DailyActivityDelta, executor: Executor = db): Promise<void> {
  const today = manilaToday();
  const [existing] = await executor
    .select()
    .from(sessionsLog)
    .where(and(eq(sessionsLog.childId, childId), eq(sessionsLog.sessionDate, today)));

  if (existing) {
    await executor
      .update(sessionsLog)
      .set({
        minutesSpent: (existing.minutesSpent ?? 0) + (delta.minutesSpent ?? 0),
        worksheetsDone: (existing.worksheetsDone ?? 0) + (delta.worksheetsDone ?? 0),
        starsEarned: (existing.starsEarned ?? 0) + (delta.starsEarned ?? 0),
        missionCompleted: existing.missionCompleted || delta.missionCompleted || false,
        endedAt: new Date(),
      })
      .where(eq(sessionsLog.id, existing.id));
    return;
  }

  await executor.insert(sessionsLog).values({
    childId,
    sessionDate: today,
    startedAt: new Date(),
    endedAt: new Date(),
    minutesSpent: delta.minutesSpent ?? 0,
    worksheetsDone: delta.worksheetsDone ?? 0,
    starsEarned: delta.starsEarned ?? 0,
    missionCompleted: delta.missionCompleted ?? false,
    rngSeed: Math.floor(Date.now() % 2_147_483_647), // not used for reproducibility here, just satisfies NOT NULL
  });
}
