import { getCurrentProgressRow } from "./currentProgress";
import { getAvailableWorksheetCodes } from "./worksheetSequence";
import { canDoChecklist } from "@/content/canDoChecklist";
import type { Subject } from "./placement";

export type CanDoStatusItem = {
  outcome_code: string;
  desc_en: string;
  desc_fil: string;
  level: number;
  done: boolean;
};

// PM §14 — "checked when all mapped sheets passed." progress only stores one row per
// (child, subject, level) with a worksheetCode POINTER, not per-worksheet history — but
// whether worksheet X has been passed is fully reconstructable: the sequence only advances
// past a code after it's passed, so a code earlier than the current position is presumed
// passed. worksheetStatus describes the LAST submission, not the code at the current pointer
// (recordWorksheetResult.ts advances worksheetCode to the NEXT untried code the moment the
// current one passes) — so the pointer position itself is never "done" from a passed status,
// EXCEPT at the very last code in the sequence, which getNextWorksheetCode() deliberately holds
// on rather than advancing past (nothing to advance to) — there, worksheetStatus genuinely does
// describe that same code.
export async function getCanDoStatus(childId: number, subject: Subject): Promise<CanDoStatusItem[]> {
  const outcomes = canDoChecklist[subject];
  const progressRow = await getCurrentProgressRow(childId, subject);
  if (!progressRow) return outcomes.map((o) => ({ ...o, done: false }));

  const results: CanDoStatusItem[] = [];
  for (const outcome of outcomes) {
    if (outcome.level > progressRow.level) {
      results.push({ ...outcome, done: false });
      continue;
    }
    if (outcome.level < progressRow.level) {
      // A lower level than the child's current one — they only advance levels via mastery,
      // which requires every worksheet in that level already passed.
      results.push({ ...outcome, done: true });
      continue;
    }

    const availableCodes = await getAvailableWorksheetCodes(subject, outcome.level);
    const currentIndex = availableCodes.indexOf(progressRow.worksheetCode);
    const isLastCode = currentIndex === availableCodes.length - 1;
    const done = outcome.worksheet_codes.every((code) => {
      const idx = availableCodes.indexOf(code);
      if (idx === -1) return false;
      if (idx < currentIndex) return true;
      if (idx === currentIndex && isLastCode) return progressRow.worksheetStatus === "passed";
      return false;
    });
    results.push({ ...outcome, done });
  }
  return results;
}
