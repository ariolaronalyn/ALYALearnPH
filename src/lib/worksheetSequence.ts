import { and, eq, inArray } from "drizzle-orm";
import { db } from "./db";
import { questionTemplates } from "./db/schema";
import type { Subject } from "./placement";

export const RENDERABLE_TYPES = ["tap", "drag_drop", "trace"] as const;
export type RenderableType = (typeof RENDERABLE_TYPES)[number];

// Renderable, non-mastery-pool codes — "mixed" (review_mix, cross-worksheet sampling) and
// "MT*" rows (the mastery-test sampling pool, Phase 6) are excluded from sequencing either way.
export async function getAvailableWorksheetCodes(
  subject: Subject,
  level: number,
  types: readonly RenderableType[] = RENDERABLE_TYPES
): Promise<string[]> {
  const rows = await db
    .select({ worksheetCode: questionTemplates.worksheetCode })
    .from(questionTemplates)
    .where(
      and(
        eq(questionTemplates.subject, subject),
        eq(questionTemplates.level, level),
        inArray(questionTemplates.templateType, types),
        eq(questionTemplates.isActive, true)
      )
    );

  const codes = Array.from(
    new Set(rows.map((r) => r.worksheetCode).filter((c): c is string => !!c && !c.startsWith("MT")))
  );
  codes.sort();
  return codes;
}

// Advances to the next code in sequence once the current one is passed; holds on the last one
// if there's nothing further (mastery-test advancement to the next level is Phase 6).
export function getNextWorksheetCode(currentCode: string, availableCodes: string[]): string | null {
  if (availableCodes.length === 0) return null;
  const idx = availableCodes.indexOf(currentCode);
  if (idx === -1) return availableCodes[0];
  return availableCodes[Math.min(idx + 1, availableCodes.length - 1)];
}
