import { and, desc, eq } from "drizzle-orm";
import { db } from "./db";
import { progress } from "./db/schema";
import type { Subject } from "./placement";

type Executor = Pick<typeof db, "select">;

// Multiple progress rows can exist per (child, subject) — one per level, since a mastery pass
// inserts a new row for the next level rather than overwriting history (recordWorksheetResult
// only ever touches the row for the worksheetCode it was given). This always resolves the
// child's CURRENT row for that subject — every caller that needs "the" progress row for a
// subject should go through this, not a bare childId+subject query. Accepts an optional
// transaction executor so it can be reused inside db.transaction() callbacks too.
//
// Ordered by updatedAt, NOT level: Phase 9's level-suggestion "review_down" (and the
// pre-existing manual move-down override) can create/touch a LOWER-level row after a higher one
// already exists, and ordering by level would keep picking the old higher row forever. Every
// write path that should become "current" (recordWorksheetResult's own update, a fresh
// placement insert, applyPlacement's onDuplicateKeyUpdate) sets/refreshes updatedAt, so "most
// recently touched" is the correct current-row signal regardless of which direction the level
// moved.
export async function getCurrentProgressRow(childId: number, subject: Subject, executor: Executor = db) {
  const [row] = await executor
    .select()
    .from(progress)
    .where(and(eq(progress.childId, childId), eq(progress.subject, subject)))
    .orderBy(desc(progress.updatedAt))
    .limit(1);
  return row ?? null;
}
