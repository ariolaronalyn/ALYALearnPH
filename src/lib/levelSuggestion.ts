import { and, desc, eq } from "drizzle-orm";
import { db } from "./db";
import { progress, progressSubmissions } from "./db/schema";
import { getCurrentProgressRow } from "./currentProgress";
import type { Subject } from "./placement";

type Executor = Pick<typeof db, "select" | "update">;

const SUGGESTION_WINDOW = 3;
const MOVE_UP_THRESHOLD = 95;
const REVIEW_DOWN_THRESHOLD = 60;

// PM §8.4 — "3 consecutive worksheets at 95%+" -> move_up; repeated <60% -> review_down. The
// manual's "fast times" qualifier is dropped — no per-worksheet timing baseline exists in
// progress/progress_submissions to check against (flagged trim). Only ever WRITES
// progress.suggestion_pending; nothing about the child's actual level changes here — a parent
// must explicitly approve or dismiss via POST /api/parent/suggestions.
export async function checkLevelSuggestion(childId: number, subject: Subject, executor: Executor = db): Promise<void> {
  const recent = await executor
    .select()
    .from(progressSubmissions)
    .where(and(eq(progressSubmissions.childId, childId), eq(progressSubmissions.subject, subject)))
    .orderBy(desc(progressSubmissions.id))
    .limit(SUGGESTION_WINDOW);

  if (recent.length < SUGGESTION_WINDOW) return;

  const scores = recent.map((r) => (r.resultJson as { score: number }).score);
  const allHigh = scores.every((s) => s >= MOVE_UP_THRESHOLD);
  const allLow = scores.every((s) => s < REVIEW_DOWN_THRESHOLD);
  if (!allHigh && !allLow) return;

  const progressRow = await getCurrentProgressRow(childId, subject, executor);
  if (!progressRow) return;

  await executor
    .update(progress)
    .set({ suggestionPending: allHigh ? "move_up" : "review_down" })
    .where(eq(progress.id, progressRow.id));
}
