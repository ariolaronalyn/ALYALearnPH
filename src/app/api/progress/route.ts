import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { progressSubmissions } from "@/lib/db/schema";
import { requireKidSession } from "@/lib/requireKid";
import { canAccess } from "@/lib/access";
import { verifyLessonToken } from "@/lib/lessonToken";
import { recordWorksheetResult } from "@/lib/recordWorksheetResult";

const schema = z.object({
  lessonToken: z.string(),
  clientAttemptId: z.string().min(1),
  answers: z.array(
    z.object({
      instanceId: z.string(),
      selectedTileIds: z.array(z.string()).optional(), // select-one / select-all / drag-collect
      placements: z.record(z.string(), z.string()).optional(), // drag-pairs: draggable tileId -> dropped zoneId
    })
  ),
  elapsedMins: z.number().int().min(0).max(60).optional(),
});

function sameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

// manual §6.3 — idempotent by client_attempt_id; §9.3 — stars are server-authoritative.
export async function POST(req: Request) {
  const child = await requireKidSession();
  if (!child) {
    return NextResponse.json({ error: { code: "NO_SESSION", message: "No kid session." } }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid input" } }, { status: 400 });
  }
  const { lessonToken, clientAttemptId, answers, elapsedMins } = parsed.data;

  const [existing] = await db
    .select()
    .from(progressSubmissions)
    .where(eq(progressSubmissions.clientAttemptId, clientAttemptId));
  if (existing) {
    return NextResponse.json(existing.resultJson);
  }

  const payload = await verifyLessonToken(lessonToken);
  if (!payload || payload.childId !== child.id) {
    return NextResponse.json({ error: { code: "TOKEN_INVALID", message: "Invalid or expired lesson." } }, { status: 400 });
  }

  const allowed = await canAccess(child, { kind: "lesson", subject: payload.subject, level: payload.level });
  if (!allowed) {
    return NextResponse.json({ error: { code: "ACCESS_DENIED", message: "This lesson isn't available on the current plan." } }, { status: 403 });
  }

  const submittedById = new Map(answers.map((a) => [a.instanceId, a.selectedTileIds ?? []]));
  const placementsById = new Map(answers.map((a) => [a.instanceId, a.placements ?? {}]));
  const total = payload.answers.length;
  const correctCount = payload.answers.filter((truth) => {
    if (truth.pairs) {
      const submitted = placementsById.get(truth.instanceId) ?? {};
      return Object.entries(truth.pairs).every(([tileId, zoneId]) => submitted[tileId] === zoneId);
    }
    const submitted = submittedById.get(truth.instanceId) ?? [];
    if (truth.targetCount !== undefined) {
      return submitted.length === truth.targetCount;
    }
    return sameSet(submitted, truth.correctTileIds);
  }).length;

  const noFail = payload.noFail;
  const score = noFail ? 100 : total > 0 ? Math.round((correctCount / total) * 100) : 0;
  const passed = noFail || score >= 70;
  const starsEarned = noFail ? total : correctCount;

  const result = await recordWorksheetResult({
    childId: child.id,
    subject: payload.subject,
    level: payload.level,
    worksheetCode: payload.worksheetCode,
    passed,
    score,
    starsEarned,
    elapsedMins,
    clientAttemptId,
  });

  return NextResponse.json(result);
}
