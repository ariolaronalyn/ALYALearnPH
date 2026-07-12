import { eq } from "drizzle-orm";
import { db } from "./db";
import { children, progress, progressSubmissions } from "./db/schema";
import { getAvailableWorksheetCodes, getNextWorksheetCode } from "./worksheetSequence";
import { getCurrentProgressRow } from "./currentProgress";
import { rolloverDayIfNeeded, completeTodayMissionIfNeeded } from "./streakAndMissions";
import { awardPetXp } from "./pet";
import { rollChest, type ChestResult } from "./chest";
import { incrementRewardClipCounter } from "./rewardClip";
import { recordDailyActivity } from "./sessionsLog";
import { checkLevelSuggestion } from "./levelSuggestion";
import { mulberry32 } from "./rng";
import type { Subject } from "./placement";

// Shared by /api/progress (tap/drag_drop) and /api/trace — the common worksheet-completion
// bookkeeping (attempts/bestScore/worksheetStatus/worksheetCode-advance/stars/timeUsedToday),
// plus the client_attempt_id dedupe insert, in one transaction.
export async function recordWorksheetResult(params: {
  childId: number;
  subject: Subject;
  level: number;
  worksheetCode: string;
  passed: boolean;
  score: number;
  starsEarned: number;
  elapsedMins?: number;
  clientAttemptId: string;
  traceAccuracy?: number; // trace worksheets only — best accuracy seen for this subject
}) {
  const { childId, subject, level, worksheetCode, passed, score, starsEarned, elapsedMins, clientAttemptId, traceAccuracy } =
    params;

  return db.transaction(async (tx) => {
    // Phase 7 — reactive day-rollover (streak/time_used_today) must run BEFORE this function's
    // own children read below, so that read already sees the fresh post-rollover state.
    await rolloverDayIfNeeded(childId, tx);

    const progressRow = await getCurrentProgressRow(childId, subject, tx);

    const bestScore = Math.max(progressRow?.bestScore ?? 0, score);
    let nextWorksheetCode = progressRow?.worksheetCode ?? worksheetCode;
    if (passed) {
      const availableCodes = await getAvailableWorksheetCodes(subject, level);
      nextWorksheetCode = getNextWorksheetCode(worksheetCode, availableCodes) ?? worksheetCode;
    }

    if (progressRow) {
      await tx
        .update(progress)
        .set({
          attempts: progressRow.attempts + 1,
          bestScore,
          worksheetStatus: passed ? "passed" : "failed",
          worksheetCode: nextWorksheetCode,
          completedAt: passed ? new Date() : progressRow.completedAt,
          updatedAt: new Date(),
          ...(traceAccuracy !== undefined
            ? { traceAccuracy: Math.max(progressRow.traceAccuracy ?? 0, traceAccuracy) }
            : {}),
        })
        .where(eq(progress.id, progressRow.id));
    }

    // Phase 7 — pet grows a little from every completed worksheet (pass or fail: effort, not
    // just success, per BP §5.2's "attachment" framing); mission completes on the first
    // worksheet of the day (proxy for the pool's flavor text — see streakAndMissions.ts);
    // chest opens on every completed lesson (Screen 13), rolled server-side with a fresh seed.
    await awardPetXp(childId, 1, tx);
    await incrementRewardClipCounter(childId, tx);
    const missionStars = await completeTodayMissionIfNeeded(childId, tx);
    const rng = mulberry32(Date.now() ^ (childId * 2654435761));
    const chest: ChestResult = await rollChest(childId, rng, tx);
    const chestStars = chest.kind === "stars" ? chest.amount : 0;

    const [childRow] = await tx.select().from(children).where(eq(children.id, childId));
    const totalStars = (childRow?.totalStars ?? 0) + starsEarned + missionStars + chestStars;
    await tx
      .update(children)
      .set({
        totalStars,
        timeUsedToday: (childRow?.timeUsedToday ?? 0) + (elapsedMins ?? 1),
      })
      .where(eq(children.id, childId));

    const resultJson = {
      starsEarned,
      totalStars,
      worksheetStatus: passed ? "passed" : "failed",
      passed,
      score,
      chest,
      missionCompleted: missionStars > 0,
    };
    await tx.insert(progressSubmissions).values({ clientAttemptId, childId, subject, resultJson });

    // Phase 9 — sessions_log upsert (weekly chart / streak calendar data) and the level
    // suggestion engine (§8.4: 3×95%+ -> move_up, 3×<60% -> review_down; parent must approve —
    // this only ever sets progress.suggestion_pending, never changes the level itself).
    await recordDailyActivity(childId, { minutesSpent: elapsedMins ?? 1, worksheetsDone: 1, starsEarned }, tx);
    await checkLevelSuggestion(childId, subject, tx);

    return resultJson;
  });
}
