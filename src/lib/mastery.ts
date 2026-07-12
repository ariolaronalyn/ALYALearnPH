import { and, eq, like } from "drizzle-orm";
import { db } from "./db";
import { children, questionTemplates } from "./db/schema";
import { getAvailableWorksheetCodes } from "./worksheetSequence";
import { getCurrentProgressRow } from "./currentProgress";
import { resolveQuestion, type ResolvedQuestion } from "./questionEngine";
import type { Rng } from "./rng";
import type { Subject } from "./placement";

const MASTERY_TEST_LENGTH = 20;

type Child = typeof children.$inferSelect;

// manual §8.3 — Mastery test: 20 questions sampled across the level's templates, difficulty>=3.
// Pass >=90% unlocks the next level. Eligibility uses the "pinned last code" check (see plan) —
// no per-worksheet history table, but advancing always holds on the last code once reached, so
// this is equivalent without a schema change.
export async function isMasteryEligible(child: Child, subject: Subject): Promise<boolean> {
  const progressRow = await getCurrentProgressRow(child.id, subject);
  if (!progressRow) return false;

  const availableCodes = await getAvailableWorksheetCodes(subject, progressRow.level);
  if (availableCodes.length === 0) return false;

  const lastCode = availableCodes[availableCodes.length - 1];
  return progressRow.worksheetCode === lastCode && progressRow.worksheetStatus === "passed";
}

export type MasteryTestInstance = { instanceId: string; templateId: number } & ResolvedQuestion;

// Excludes trace-type MT rows (letter_trace/number_trace) — see plan's "Context" section for
// why: mixing continuous canvas tracing into this discrete tap/drag test flow is out of scope
// for now. The other ~5 tap/drag_drop templates per subject/level are plenty for 20 questions.
export async function generateMasteryTest(
  subject: Subject,
  level: number,
  childName: string,
  rng: Rng
): Promise<MasteryTestInstance[]> {
  const templates = await db
    .select()
    .from(questionTemplates)
    .where(
      and(
        eq(questionTemplates.subject, subject),
        eq(questionTemplates.level, level),
        like(questionTemplates.worksheetCode, "MT%"),
        eq(questionTemplates.isActive, true)
      )
    );
  const usable = templates.filter((t) => t.templateType !== "trace");
  if (usable.length === 0) return [];

  const instances: MasteryTestInstance[] = [];
  for (let i = 0; i < MASTERY_TEST_LENGTH; i++) {
    const template = usable[i % usable.length];
    const resolved = resolveQuestion(
      { id: template.id, subject: template.subject, level: template.level, templateJson: template.templateJson as Record<string, unknown> },
      rng,
      childName
    );
    instances.push({ instanceId: `mt-${template.id}-${i}`, templateId: template.id, ...resolved });
  }
  return instances;
}
