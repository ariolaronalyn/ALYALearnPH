import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { progress, progressSubmissions } from "@/lib/db/schema";
import { requireKidSession } from "@/lib/requireKid";
import { canAccess } from "@/lib/access";
import { verifyMasteryToken } from "@/lib/lessonToken";
import { getAvailableWorksheetCodes } from "@/lib/worksheetSequence";
import { getCurrentProgressRow } from "@/lib/currentProgress";
import { awardBadgeIfNew } from "@/lib/badges";

const MASTERY_PASS_THRESHOLD = 90;
const MAX_LEVEL = 7;

const schema = z.object({
  masteryToken: z.string(),
  clientAttemptId: z.string().min(1),
  answers: z.array(
    z.object({
      instanceId: z.string(),
      selectedTileIds: z.array(z.string()).optional(),
      placements: z.record(z.string(), z.string()).optional(),
    })
  ),
});

function sameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

function sameOrder(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

// manual §8.3 — Mastery test: pass >=90% unlocks the next level (that subject only), awards a
// certificate + badge. Single-attempt scoring — a test isn't practice like regular worksheets.
export async function POST(req: Request) {
  const child = await requireKidSession();
  if (!child) {
    return NextResponse.json({ error: { code: "NO_SESSION", message: "No kid session." } }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid input" } }, { status: 400 });
  }
  const { masteryToken, clientAttemptId, answers } = parsed.data;

  const [existing] = await db
    .select()
    .from(progressSubmissions)
    .where(eq(progressSubmissions.clientAttemptId, clientAttemptId));
  if (existing) {
    return NextResponse.json(existing.resultJson);
  }

  const payload = await verifyMasteryToken(masteryToken);
  if (!payload || payload.childId !== child.id) {
    return NextResponse.json({ error: { code: "TOKEN_INVALID", message: "Invalid or expired test." } }, { status: 400 });
  }

  const allowed = await canAccess(child, { kind: "lesson", subject: payload.subject, level: payload.level });
  if (!allowed) {
    return NextResponse.json({ error: { code: "ACCESS_DENIED", message: "This isn't available on the current plan." } }, { status: 403 });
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
    if (truth.targetCount !== undefined) return submitted.length === truth.targetCount;
    if (truth.mode === "select-in-order") return sameOrder(submitted, truth.correctTileIds);
    return sameSet(submitted, truth.correctTileIds);
  }).length;

  const score = total > 0 ? Math.round((correctCount / total) * 100) : 0;
  const passed = score >= MASTERY_PASS_THRESHOLD;

  const result = await db.transaction(async (tx) => {
    const progressRow = await getCurrentProgressRow(child.id, payload.subject, tx);

    let newLevel: number | null = null;
    let badgeAwarded = false;

    if (progressRow) {
      await tx.update(progress).set({ masteryUnlocked: passed, updatedAt: new Date() }).where(eq(progress.id, progressRow.id));
    }

    if (passed) {
      badgeAwarded = await awardBadgeIfNew(child.id, "level_up_1");

      if (payload.level < MAX_LEVEL) {
        newLevel = payload.level + 1;
        const nextCodes = await getAvailableWorksheetCodes(payload.subject, newLevel);
        const firstCode = nextCodes[0] ?? `${newLevel}A`;
        await tx.insert(progress).values({
          childId: child.id,
          subject: payload.subject,
          level: newLevel,
          worksheetCode: firstCode,
          worksheetStatus: "in_progress",
          levelSetBy: "auto",
        });
      }
    }

    const resultJson = {
      passed,
      score,
      newLevel,
      badgeAwarded,
      certificateUrl: passed ? `/api/certificate?childId=${child.id}&subject=${payload.subject}&level=${payload.level}` : null,
    };
    await tx.insert(progressSubmissions).values({ clientAttemptId, childId: child.id, resultJson });
    return resultJson;
  });

  return NextResponse.json(result);
}
