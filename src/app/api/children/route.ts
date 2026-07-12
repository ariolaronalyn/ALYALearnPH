import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { children } from "@/lib/db/schema";
import { requireParentSession } from "@/lib/requireParent";
import { getMaxChildrenForParent } from "@/lib/planLimits";
import { applyPlacement, PlacementError, type Subject } from "@/lib/placement";
import { serializeChild } from "@/lib/serializeChild";

const SUBJECTS: Subject[] = ["reading", "math", "writing"];

const levelMap = z.object({ reading: z.number().min(1).max(7), math: z.number().min(1).max(7), writing: z.number().min(1).max(7) });

const createSchema = z.object({
  name: z.string().min(1).max(100),
  age: z.number().int().min(2).max(12),
  avatar: z.string().max(255).optional(),
  dailyLimitMins: z.number().int().min(1).max(1440).optional(),
  placementMode: z.enum(["age", "manual", "placement_test"]),
  manualLevels: levelMap.partial().optional(),
  testLevels: levelMap.partial().optional(),
});

export async function GET() {
  const parent = await requireParentSession();
  if (!parent) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Parent login required." } }, { status: 401 });
  }

  const rows = await db
    .select()
    .from(children)
    .where(and(eq(children.parentId, parent.parentId), isNull(children.archivedAt)));

  const maxChildren = await getMaxChildrenForParent(parent.parentId);

  return NextResponse.json({ children: rows.map(serializeChild), maxChildren });
}

export async function POST(req: Request) {
  const parent = await requireParentSession();
  if (!parent) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Parent login required." } }, { status: 401 });
  }

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message ?? "Invalid input" } },
      { status: 400 }
    );
  }
  const { name, age, avatar, dailyLimitMins, placementMode, manualLevels, testLevels } = parsed.data;

  if (placementMode === "manual" && (!manualLevels || SUBJECTS.some((s) => manualLevels[s] === undefined))) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "manualLevels for reading, math, and writing are required." } },
      { status: 400 }
    );
  }
  if (placementMode === "placement_test" && (!testLevels || SUBJECTS.some((s) => testLevels[s] === undefined))) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "testLevels for reading, math, and writing are required." } },
      { status: 400 }
    );
  }

  const [existingCount, maxChildren] = await Promise.all([
    db
      .select()
      .from(children)
      .where(and(eq(children.parentId, parent.parentId), isNull(children.archivedAt))),
    getMaxChildrenForParent(parent.parentId),
  ]);
  if (existingCount.length >= maxChildren) {
    return NextResponse.json(
      { error: { code: "PLAN_LIMIT", message: "Free plan allows 1 child" } },
      { status: 400 }
    );
  }

  const result = await db.insert(children).values({
    parentId: parent.parentId,
    name,
    age,
    avatar,
    dailyLimitMins: dailyLimitMins ?? 30,
    placementMode,
  });
  const childId = Number(result[0].insertId);

  try {
    const placements = [];
    for (const subject of SUBJECTS) {
      placements.push(
        await applyPlacement({
          childId,
          subject,
          mode: placementMode,
          manualLevel: manualLevels?.[subject],
          testLevel: testLevels?.[subject],
        })
      );
    }
    return NextResponse.json({ childId, placements });
  } catch (err) {
    if (err instanceof PlacementError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: 400 });
    }
    throw err;
  }
}
