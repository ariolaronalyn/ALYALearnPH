import { eq } from "drizzle-orm";
import { db } from "./db";
import { children, progress, progressSubmissions } from "./db/schema";
import { getAvailableWorksheetCodes, getNextWorksheetCode } from "./worksheetSequence";
import { getCurrentProgressRow } from "./currentProgress";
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

    const [childRow] = await tx.select().from(children).where(eq(children.id, childId));
    const totalStars = (childRow?.totalStars ?? 0) + starsEarned;
    await tx
      .update(children)
      .set({
        totalStars,
        timeUsedToday: (childRow?.timeUsedToday ?? 0) + (elapsedMins ?? 1),
      })
      .where(eq(children.id, childId));

    const resultJson = { starsEarned, totalStars, worksheetStatus: passed ? "passed" : "failed", passed, score };
    await tx.insert(progressSubmissions).values({ clientAttemptId, childId, resultJson });

    return resultJson;
  });
}
