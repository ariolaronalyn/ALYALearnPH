import { NextResponse } from "next/server";
import { requireKidSession } from "@/lib/requireKid";
import { canAccess } from "@/lib/access";
import { isMasteryEligible, generateMasteryTest } from "@/lib/mastery";
import { getCurrentProgressRow } from "@/lib/currentProgress";
import { mulberry32 } from "@/lib/rng";
import { signMasteryToken } from "@/lib/lessonToken";
import type { Subject } from "@/lib/placement";

const SUBJECTS = ["reading", "math", "writing"];

// manual Screen 14 — "Time for your Level Test!" only reachable once every regular worksheet
// in the level has been passed.
export async function GET(req: Request) {
  const child = await requireKidSession();
  if (!child) {
    return NextResponse.json({ error: { code: "NO_SESSION", message: "No kid session." } }, { status: 401 });
  }

  const subject = new URL(req.url).searchParams.get("subject");
  if (!subject || !SUBJECTS.includes(subject)) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "subject must be reading, math, or writing." } }, { status: 400 });
  }
  const typedSubject = subject as Subject;

  const eligible = await isMasteryEligible(child, typedSubject);
  if (!eligible) {
    return NextResponse.json({ error: { code: "NOT_ELIGIBLE", message: "Finish every worksheet in this level first." } }, { status: 400 });
  }

  const progressRow = await getCurrentProgressRow(child.id, typedSubject);
  if (!progressRow) {
    return NextResponse.json({ error: { code: "NOT_PLACED", message: "This child hasn't been placed in this subject yet." } }, { status: 400 });
  }

  const allowed = await canAccess(child, { kind: "lesson", subject: typedSubject, level: progressRow.level });
  if (!allowed) {
    return NextResponse.json({ error: { code: "ACCESS_DENIED", message: "This isn't available on the current plan." } }, { status: 403 });
  }

  const rng = mulberry32(Date.now() ^ (child.id * 2654435761));
  const questions = await generateMasteryTest(typedSubject, progressRow.level, child.name, rng);
  if (questions.length === 0) {
    return NextResponse.json({ error: { code: "NO_CONTENT", message: "No mastery test content available yet for this level." } }, { status: 400 });
  }

  const masteryToken = await signMasteryToken({
    childId: child.id,
    subject: typedSubject,
    level: progressRow.level,
    answers: questions.map((q) => ({
      instanceId: q.instanceId,
      templateId: q.templateId,
      correctTileIds: q.correctTileIds,
      mode: q.mode,
      pairs: q.pairs,
      targetCount: q.targetCount,
    })),
  });

  return NextResponse.json({
    available: true,
    masteryToken,
    level: progressRow.level,
    questions: questions.map((q) => ({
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
