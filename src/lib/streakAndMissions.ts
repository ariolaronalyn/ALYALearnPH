import { and, eq } from "drizzle-orm";
import { db } from "./db";
import { children, childInventory, dailyMissions } from "./db/schema";
import { dailyMissionPool } from "@/content/dailyMissionPool";
import { manilaToday, manilaYesterday } from "./manilaDate";
import { awardBadgeIfNew } from "./badges";
import { getAvgUnlockedLevel } from "./getAvgUnlockedLevel";

type Executor = Pick<typeof db, "select" | "insert" | "update" | "delete">;

// PM §9.2/§22.2 — the manual specs a literal midnight-Manila cron ("time_used_today=0; if
// yesterday had mission_completed -> streak_days++ else 0"). No cron infra exists in this
// project (confirmed during the Constitution audit), so this runs reactively instead, at the
// start of the child's first activity of a new Manila day — same end result, no new
// infrastructure. Safe to call on every activity; it's a no-op once already rolled over today.
export async function rolloverDayIfNeeded(childId: number, executor: Executor = db): Promise<void> {
  const today = manilaToday();
  const [child] = await executor.select().from(children).where(eq(children.id, childId));
  if (!child || child.lastActiveDate === today) return;

  if (!child.lastActiveDate) {
    // First-ever activity — nothing to evaluate yet, just start tracking from today.
    await executor.update(children).set({ lastActiveDate: today, timeUsedToday: 0 }).where(eq(children.id, childId));
    return;
  }

  const yesterday = manilaYesterday(today);
  const [yesterdayMission] = await executor
    .select()
    .from(dailyMissions)
    .where(and(eq(dailyMissions.childId, childId), eq(dailyMissions.missionDate, yesterday)));

  let newStreak: number;
  if (yesterdayMission?.isCompleted) {
    newStreak = (child.streakDays ?? 0) + 1;
  } else {
    // BP §5.2 — "Streak Freeze item available in reward shop" consumes instead of resetting.
    const [freeze] = await executor
      .select()
      .from(childInventory)
      .where(and(eq(childInventory.childId, childId), eq(childInventory.itemCode, "streak_freeze")));
    if (freeze) {
      await executor.delete(childInventory).where(eq(childInventory.id, freeze.id));
      newStreak = child.streakDays ?? 0;
    } else {
      newStreak = 0;
    }
  }

  await executor
    .update(children)
    .set({ lastActiveDate: today, timeUsedToday: 0, streakDays: newStreak })
    .where(eq(children.id, childId));

  if (newStreak === 3) await awardBadgeIfNew(childId, "streak_3");
  if (newStreak === 7) await awardBadgeIfNew(childId, "streak_7");
}

export type TodayMission = { id: number; missionDesc: string | null; isCompleted: boolean; starsReward: number };

// Lazily assigns today's mission from the pool if none exists yet — excludes the one
// `real_world:true` entry (needs a parent-approval UI surface that's out of scope this phase).
export async function getOrAssignTodayMission(childId: number, executor: Executor = db): Promise<TodayMission> {
  const today = manilaToday();
  const [existing] = await executor
    .select()
    .from(dailyMissions)
    .where(and(eq(dailyMissions.childId, childId), eq(dailyMissions.missionDate, today)));
  if (existing) {
    return { id: existing.id, missionDesc: existing.missionDesc, isCompleted: !!existing.isCompleted, starsReward: existing.starsReward ?? 10 };
  }

  const avgLevel = Math.max(1, Math.min(2, Math.round(await getAvgUnlockedLevel(childId))));
  const eligible = dailyMissionPool.filter((m) => !m.real_world);
  const levelMatched = eligible.filter((m) => m.level === avgLevel);
  const pool = levelMatched.length > 0 ? levelMatched : eligible;
  const chosen = pool[Math.floor(Math.random() * pool.length)];

  await executor.insert(dailyMissions).values({ childId, missionDate: today, missionDesc: chosen.desc_en, starsReward: 10 });
  const [created] = await executor
    .select()
    .from(dailyMissions)
    .where(and(eq(dailyMissions.childId, childId), eq(dailyMissions.missionDate, today)));
  return { id: created.id, missionDesc: created.missionDesc, isCompleted: !!created.isCompleted, starsReward: created.starsReward ?? 10 };
}

// Completion proxy: "at least 1 worksheet completed today" — a deliberate simplification of
// the pool's flavor text ("Learn 3 new letter sounds + count to 5"), not literal parsing of it.
// Returns the stars to award (0 if already completed today, or on a repeat call same day).
export async function completeTodayMissionIfNeeded(childId: number, executor: Executor = db): Promise<number> {
  const mission = await getOrAssignTodayMission(childId, executor);
  if (mission.isCompleted) return 0;
  await executor.update(dailyMissions).set({ isCompleted: true, completedAt: new Date() }).where(eq(dailyMissions.id, mission.id));
  return mission.starsReward;
}
