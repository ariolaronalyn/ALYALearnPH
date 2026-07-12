import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { progress, questionTemplates } from "@/lib/db/schema";
import { requireKidSession } from "@/lib/requireKid";
import { canAccess } from "@/lib/access";
import { getAvailableWorksheetCodes, RENDERABLE_TYPES } from "@/lib/worksheetSequence";
import { getCurrentProgressRow } from "@/lib/currentProgress";
import { resolveQuestion } from "@/lib/questionEngine";
import { resolveTraceItems } from "@/lib/traceCharacters";
import { mulberry32 } from "@/lib/rng";
import { signLessonToken } from "@/lib/lessonToken";
import { maybeServeRewardClip } from "@/lib/rewardClip";
import type { Subject } from "@/lib/placement";

const SUBJECTS = ["reading", "math", "writing"];

export async function GET(req: Request) {
  const child = await requireKidSession();
  if (!child) {
    return NextResponse.json({ error: { code: "NO_SESSION", message: "No kid session." } }, { status: 401 });
  }

  // PM §9.4 — "reward_clip (w1, max 1 per 3 activities)": served instead of the normal
  // worksheet when the counter's ready, ahead of the subject-scoped lookup below.
  const clipRng = mulberry32(Date.now() ^ (child.id * 2654435761));
  const clip = await maybeServeRewardClip(child.id, clipRng);
  if (clip) {
    return NextResponse.json({ available: true, kind: "reward_clip", story: clip });
  }

  const subject = new URL(req.url).searchParams.get("subject");
  if (!subject || !SUBJECTS.includes(subject)) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "subject must be reading, math, or writing." } }, { status: 400 });
  }
  const typedSubject = subject as Subject;

  const progressRow = await getCurrentProgressRow(child.id, typedSubject);
  if (!progressRow) {
    return NextResponse.json({ error: { code: "NOT_PLACED", message: "This child hasn't been placed in this subject yet." } }, { status: 400 });
  }

  const allowed = await canAccess(child, { kind: "lesson", subject: typedSubject, level: progressRow.level });
  if (!allowed) {
    return NextResponse.json({ error: { code: "ACCESS_DENIED", message: "This lesson isn't available on the current plan." } }, { status: 403 });
  }

  const availableCodes = await getAvailableWorksheetCodes(typedSubject, progressRow.level);
  if (availableCodes.length === 0) {
    return NextResponse.json({ available: false, message: "No lessons available yet for this level." });
  }

  let worksheetCode = progressRow.worksheetCode;
  if (!availableCodes.includes(worksheetCode)) {
    worksheetCode = availableCodes[0];
    await db.update(progress).set({ worksheetCode, updatedAt: new Date() }).where(eq(progress.id, progressRow.id));
  }

  const [templateRow] = await db
    .select()
    .from(questionTemplates)
    .where(
      and(
        eq(questionTemplates.subject, typedSubject),
        eq(questionTemplates.level, progressRow.level),
        eq(questionTemplates.worksheetCode, worksheetCode),
        inArray(questionTemplates.templateType, RENDERABLE_TYPES)
      )
    );
  if (!templateRow) {
    return NextResponse.json({ available: false, message: "No lessons available yet for this level." });
  }

  if (templateRow.templateType === "trace") {
    const tj = templateRow.templateJson as {
      characters: string;
      questions_per_sheet?: number;
      pass_accuracy?: number;
      tolerance_px?: number;
      relax_under_age?: number;
      mechanic?: string;
    };
    const rng = mulberry32(Date.now() ^ (child.id * 2654435761));
    const items = resolveTraceItems(tj.characters, {
      count: tj.questions_per_sheet ?? 4,
      rng,
      childName: child.name,
    });

    return NextResponse.json({
      available: true,
      kind: "trace",
      worksheetCode,
      level: progressRow.level,
      passAccuracy: (child.age < 4 && tj.relax_under_age) ? 50 : tj.pass_accuracy ?? 70,
      tolerancePx: child.age <= 3 ? 40 : tj.tolerance_px ?? 24,
      items,
    });
  }

  const templateJson = templateRow.templateJson as { questions_per_sheet?: number; no_fail?: boolean };
  const questionsPerSheet = templateJson.questions_per_sheet ?? 5;
  const noFail = templateJson.no_fail === true || child.age <= 3;

  const rng = mulberry32(Date.now() ^ (child.id * 2654435761));
  const instances = Array.from({ length: questionsPerSheet }, (_, i) => {
    const resolved = resolveQuestion(
      { id: templateRow.id, subject: templateRow.subject, level: templateRow.level, templateJson: templateRow.templateJson as Record<string, unknown> },
      rng,
      child.name
    );
    return { instanceId: `${templateRow.id}-${i}`, ...resolved };
  });

  const lessonToken = await signLessonToken({
    childId: child.id,
    subject: typedSubject,
    worksheetCode,
    level: progressRow.level,
    noFail,
    answers: instances.map((q) => ({
      instanceId: q.instanceId,
      templateId: templateRow.id,
      correctTileIds: q.correctTileIds,
      pairs: q.pairs,
      targetCount: q.targetCount,
    })),
  });

  return NextResponse.json({
    available: true,
    kind: "select",
    lessonToken,
    worksheetCode,
    level: progressRow.level,
    noFail,
    questions: instances.map((q) => ({
      instanceId: q.instanceId,
      mode: q.mode,
      promptEn: q.promptEn,
      promptFil: q.promptFil,
      tiles: q.tiles,
      correctTileIds: q.correctTileIds,
      groups: q.groups,
      zones: q.zones,
      pairs: q.pairs,
      targetCount: q.targetCount,
    })),
  });
}
