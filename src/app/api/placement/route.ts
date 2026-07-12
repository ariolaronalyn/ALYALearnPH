import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { children } from "@/lib/db/schema";
import { requireParentSession } from "@/lib/requireParent";
import { applyPlacement, PlacementError } from "@/lib/placement";

const schema = z.object({
  childId: z.number().int(),
  subject: z.enum(["reading", "math", "writing"]),
  mode: z.enum(["age", "manual", "placement_test"]),
  manualLevel: z.number().int().min(1).max(7).optional(),
  testLevel: z.number().int().min(1).max(7).optional(),
});

// manual §6.1 — Run/re-run placement check; writes progress.level, level_set_by
export async function POST(req: Request) {
  const parent = await requireParentSession();
  if (!parent) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Parent login required." } }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message ?? "Invalid input" } },
      { status: 400 }
    );
  }
  const { childId, subject, mode, manualLevel, testLevel } = parsed.data;

  const [child] = await db.select().from(children).where(eq(children.id, childId));
  if (!child || child.parentId !== parent.parentId || child.archivedAt) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Child not found." } }, { status: 404 });
  }

  try {
    const result = await applyPlacement({ childId, subject, mode, manualLevel, testLevel });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof PlacementError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: 400 });
    }
    throw err;
  }
}
