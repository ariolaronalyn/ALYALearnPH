import { and, desc, eq } from "drizzle-orm";
import { db } from "./db";
import { children, progress } from "./db/schema";
import { computeAgeLevel } from "./level";

export type Subject = "reading" | "math" | "writing";
export type PlacementMode = "age" | "manual" | "placement_test";

export class PlacementError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const RECHECK_DAYS = 30;

// Shared by child creation and the standalone /api/placement re-run endpoint.
export async function applyPlacement(params: {
  childId: number;
  subject: Subject;
  mode: PlacementMode;
  manualLevel?: number;
  testLevel?: number;
}) {
  const { childId, subject, mode } = params;

  const [child] = await db.select().from(children).where(eq(children.id, childId));
  if (!child) throw new PlacementError("CHILD_NOT_FOUND", "Child not found.");

  let level: number;
  let levelSetBy: "auto" | "parent" | "placement";

  if (mode === "age") {
    level = computeAgeLevel(child.age);
    levelSetBy = "auto";
  } else if (mode === "manual") {
    if (!params.manualLevel || params.manualLevel < 1 || params.manualLevel > 7) {
      throw new PlacementError("VALIDATION_ERROR", "manualLevel must be between 1 and 7.");
    }
    level = params.manualLevel;
    levelSetBy = "parent";
  } else {
    if (!params.testLevel || params.testLevel < 1 || params.testLevel > 7) {
      throw new PlacementError("VALIDATION_ERROR", "testLevel must be between 1 and 7.");
    }
    // Blueprint §1.5 — the placement check can be retaken once per month per subject.
    const [lastTest] = await db
      .select()
      .from(progress)
      .where(
        and(eq(progress.childId, childId), eq(progress.subject, subject), eq(progress.levelSetBy, "placement"))
      )
      .orderBy(desc(progress.updatedAt))
      .limit(1);
    if (lastTest?.updatedAt) {
      const daysSince = (Date.now() - lastTest.updatedAt.getTime()) / (1000 * 60 * 60 * 24);
      if (daysSince < RECHECK_DAYS) {
        throw new PlacementError(
          "PLACEMENT_TOO_SOON",
          "This subject's placement check can only be retaken once a month."
        );
      }
    }
    level = params.testLevel;
    levelSetBy = "placement";
  }

  // Clear any untouched placeholder row for this subject before writing the fresh placement —
  // never touch rows that already reflect real attempts.
  await db
    .delete(progress)
    .where(
      and(
        eq(progress.childId, childId),
        eq(progress.subject, subject),
        eq(progress.worksheetStatus, "in_progress"),
        eq(progress.attempts, 0)
      )
    );

  const worksheetCode = `${level}A`;
  await db
    .insert(progress)
    .values({ childId, subject, level, worksheetCode, worksheetStatus: "in_progress", levelSetBy })
    .onDuplicateKeyUpdate({ set: { level, worksheetStatus: "in_progress", levelSetBy, attempts: 0, updatedAt: new Date() } });

  return { subject, level, levelSetBy };
}
