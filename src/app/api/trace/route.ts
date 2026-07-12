import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { childTraceLogs, progressSubmissions, questionTemplates } from "@/lib/db/schema";
import { requireKidSession } from "@/lib/requireKid";
import { canAccess } from "@/lib/access";
import { recordWorksheetResult } from "@/lib/recordWorksheetResult";
import { getCurrentProgressRow } from "@/lib/currentProgress";
import type { Subject } from "@/lib/placement";

const SUBJECTS = ["reading", "math", "writing"];

const schema = z.object({
  clientAttemptId: z.string().min(1),
  subject: z.enum(["reading", "math", "writing"]),
  results: z.array(
    z.object({
      character: z.string().min(1),
      accuracy: z.number().min(0).max(100),
      strokeCount: z.number().int().min(0),
      durationMs: z.number().int().min(0),
      strokeData: z.unknown(),
    })
  ),
  elapsedMins: z.number().int().min(0).max(60).optional(),
});

// manual §12/§6.1 — trace accuracy is client-computed (the manual's own wire shape sends a
// plain `accuracy` number; there's no practical server-side canvas to re-render and verify
// against, and this isn't a high-stakes context). Appends child_trace_logs, updates
// progress.trace_accuracy, and shares /api/progress's worksheet-completion bookkeeping.
export async function POST(req: Request) {
  const child = await requireKidSession();
  if (!child) {
    return NextResponse.json({ error: { code: "NO_SESSION", message: "No kid session." } }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid input" } }, { status: 400 });
  }
  const { clientAttemptId, subject, results, elapsedMins } = parsed.data;
  if (!SUBJECTS.includes(subject) || results.length === 0) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid input" } }, { status: 400 });
  }
  const typedSubject = subject as Subject;

  const [existing] = await db
    .select()
    .from(progressSubmissions)
    .where(eq(progressSubmissions.clientAttemptId, clientAttemptId));
  if (existing) {
    return NextResponse.json(existing.resultJson);
  }

  const progressRow = await getCurrentProgressRow(child.id, typedSubject);
  if (!progressRow) {
    return NextResponse.json({ error: { code: "NOT_PLACED", message: "This child hasn't been placed in this subject yet." } }, { status: 400 });
  }

  const allowed = await canAccess(child, { kind: "lesson", subject: typedSubject, level: progressRow.level });
  if (!allowed) {
    return NextResponse.json({ error: { code: "ACCESS_DENIED", message: "This lesson isn't available on the current plan." } }, { status: 403 });
  }

  const [templateRow] = await db
    .select()
    .from(questionTemplates)
    .where(
      and(
        eq(questionTemplates.subject, typedSubject),
        eq(questionTemplates.level, progressRow.level),
        eq(questionTemplates.worksheetCode, progressRow.worksheetCode),
        eq(questionTemplates.templateType, "trace")
      )
    );
  if (!templateRow) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "No matching trace worksheet." } }, { status: 404 });
  }
  const tj = templateRow.templateJson as { pass_accuracy?: number; relax_under_age?: number };
  const effectiveThreshold = child.age < 4 && tj.relax_under_age ? 50 : tj.pass_accuracy ?? 70;

  const bestAccuracy = Math.max(...results.map((r) => r.accuracy));
  const score = Math.round(results.reduce((sum, r) => sum + r.accuracy, 0) / results.length);
  const passed = score >= effectiveThreshold;
  const starsEarned = results.filter((r) => r.accuracy >= effectiveThreshold).length;

  await db.insert(childTraceLogs).values(
    results.map((r) => ({
      childId: child.id,
      progressId: progressRow.id,
      characterTraced: r.character,
      accuracy: Math.round(r.accuracy),
      strokeCount: r.strokeCount,
      durationMs: r.durationMs,
      strokeData: r.strokeData,
    }))
  );

  const result = await recordWorksheetResult({
    childId: child.id,
    subject: typedSubject,
    level: progressRow.level,
    worksheetCode: progressRow.worksheetCode,
    passed,
    score,
    starsEarned,
    elapsedMins,
    clientAttemptId,
    traceAccuracy: bestAccuracy,
  });

  return NextResponse.json(result);
}
