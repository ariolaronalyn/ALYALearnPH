import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { children, progress } from "@/lib/db/schema";
import { requireParentSession } from "@/lib/requireParent";
import { getCurrentProgressRow } from "@/lib/currentProgress";
import { applyPlacement, PlacementError } from "@/lib/placement";

const schema = z.object({
  childId: z.number().int(),
  subject: z.enum(["reading", "math", "writing"]),
  action: z.enum(["approve", "dismiss"]),
});

// PM §8.4 — "NOTHING changes without parent action." checkLevelSuggestion() (recordWorksheetResult.ts)
// only ever WRITES progress.suggestion_pending; this is the one place it actually turns into a
// level change (approve) or gets cleared (dismiss).
export async function POST(req: Request) {
  const parent = await requireParentSession();
  if (!parent) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Parent login required." } }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid input" } }, { status: 400 });
  }
  const { childId, subject, action } = parsed.data;

  const [child] = await db.select().from(children).where(eq(children.id, childId));
  if (!child || child.parentId !== parent.parentId || child.archivedAt) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Child not found." } }, { status: 404 });
  }

  const progressRow = await getCurrentProgressRow(childId, subject);
  if (!progressRow || progressRow.suggestionPending === "none") {
    return NextResponse.json({ error: { code: "NO_SUGGESTION", message: "No pending suggestion for this subject." } }, { status: 400 });
  }

  if (action === "dismiss") {
    await db.update(progress).set({ suggestionPending: "none" }).where(eq(progress.id, progressRow.id));
    return NextResponse.json({ ok: true, action: "dismissed" });
  }

  const delta = progressRow.suggestionPending === "move_up" ? 1 : -1;
  const newLevel = Math.max(1, Math.min(7, progressRow.level + delta));

  try {
    const placement = await applyPlacement({ childId, subject, mode: "manual", manualLevel: newLevel });
    await db.update(progress).set({ suggestionPending: "none" }).where(eq(progress.id, progressRow.id));
    return NextResponse.json({ ok: true, action: "approved", placement });
  } catch (err) {
    if (err instanceof PlacementError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: 400 });
    }
    throw err;
  }
}
