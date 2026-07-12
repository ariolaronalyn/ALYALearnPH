import { and, desc, eq } from "drizzle-orm";
import { db } from "./db";
import { progress } from "./db/schema";
import type { Subject } from "./placement";

type Executor = Pick<typeof db, "select">;

// Multiple progress rows can exist per (child, subject) — one per level, since a mastery pass
// inserts a new row for the next level rather than overwriting history (recordWorksheetResult
// only ever touches the row for the worksheetCode it was given). This always resolves the
// child's CURRENT (highest-level) row for that subject — every caller that needs "the" progress
// row for a subject should go through this, not a bare childId+subject query. Accepts an
// optional transaction executor so it can be reused inside db.transaction() callbacks too.
export async function getCurrentProgressRow(childId: number, subject: Subject, executor: Executor = db) {
  const [row] = await executor
    .select()
    .from(progress)
    .where(and(eq(progress.childId, childId), eq(progress.subject, subject)))
    .orderBy(desc(progress.level))
    .limit(1);
  return row ?? null;
}
