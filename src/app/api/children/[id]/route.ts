import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { children, users } from "@/lib/db/schema";
import { requireParentSession } from "@/lib/requireParent";
import { applyPlacement, PlacementError } from "@/lib/placement";
import { serializeChild } from "@/lib/serializeChild";

const patchSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  avatar: z.string().max(255).optional(),
  dailyLimitMins: z.number().int().min(1).max(1440).optional(),
  pin: z.union([z.string().regex(/^\d{4}$/), z.null()]).optional(),
  age: z.number().int().min(2).max(12).optional(),
  bedtimeModeEnabled: z.boolean().optional(),
  levelAdjustment: z
    .object({ subject: z.enum(["reading", "math", "writing"]), level: z.number().int().min(1).max(7) })
    .optional(),
  parentPin: z.string().regex(/^\d{4}$/).optional(),
});

async function loadOwnedChild(parentId: number, childId: number) {
  const [child] = await db.select().from(children).where(eq(children.id, childId));
  if (!child || child.parentId !== parentId || child.archivedAt) return null;
  return child;
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const parent = await requireParentSession();
  if (!parent) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Parent login required." } }, { status: 401 });
  }

  const childId = Number(params.id);
  const child = await loadOwnedChild(parent.parentId, childId);
  if (!child) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Child not found." } }, { status: 404 });
  }

  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message ?? "Invalid input" } },
      { status: 400 }
    );
  }
  const { name, avatar, dailyLimitMins, pin, age, levelAdjustment, parentPin, bedtimeModeEnabled } = parsed.data;

  // manual DDL has no parent-PIN column of its own reasoning — Blueprint Screen 5 requires
  // parent-PIN re-confirmation specifically for age changes and level adjustments.
  if (age !== undefined || levelAdjustment !== undefined) {
    if (!parentPin) {
      return NextResponse.json(
        { error: { code: "PARENT_PIN_REQUIRED", message: "Parent PIN required for this change." } },
        { status: 400 }
      );
    }
    const [parentUser] = await db.select().from(users).where(eq(users.id, parent.parentId));
    if (!parentUser.parentPin) {
      return NextResponse.json(
        { error: { code: "PARENT_PIN_NOT_SET", message: "Set a parent PIN first." } },
        { status: 400 }
      );
    }
    const pinValid = await bcrypt.compare(parentPin, parentUser.parentPin);
    if (!pinValid) {
      return NextResponse.json(
        { error: { code: "PARENT_PIN_INVALID", message: "Incorrect parent PIN." } },
        { status: 401 }
      );
    }
  }

  const updates: Partial<typeof children.$inferInsert> = {};
  if (name !== undefined) updates.name = name;
  if (avatar !== undefined) updates.avatar = avatar;
  if (dailyLimitMins !== undefined) updates.dailyLimitMins = dailyLimitMins;
  if (age !== undefined) updates.age = age;
  if (pin !== undefined) updates.pin = pin === null ? null : await bcrypt.hash(pin, 12);
  if (bedtimeModeEnabled !== undefined) updates.bedtimeModeEnabled = bedtimeModeEnabled;

  if (Object.keys(updates).length > 0) {
    await db.update(children).set(updates).where(eq(children.id, childId));
  }

  let placement = null;
  if (levelAdjustment) {
    try {
      placement = await applyPlacement({
        childId,
        subject: levelAdjustment.subject,
        mode: "manual",
        manualLevel: levelAdjustment.level,
      });
    } catch (err) {
      if (err instanceof PlacementError) {
        return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: 400 });
      }
      throw err;
    }
  }

  const [updated] = await db.select().from(children).where(eq(children.id, childId));
  return NextResponse.json({ child: serializeChild(updated), placement });
}

const deleteSchema = z.object({ confirm: z.string() });

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const parent = await requireParentSession();
  if (!parent) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Parent login required." } }, { status: 401 });
  }

  const childId = Number(params.id);
  const child = await loadOwnedChild(parent.parentId, childId);
  if (!child) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Child not found." } }, { status: 404 });
  }

  const parsed = deleteSchema.safeParse(await req.json());
  if (!parsed.success || parsed.data.confirm !== "DELETE") {
    return NextResponse.json(
      { error: { code: "CONFIRM_MISMATCH", message: 'Type "DELETE" to confirm.' } },
      { status: 400 }
    );
  }

  await db.update(children).set({ archivedAt: new Date() }).where(eq(children.id, childId));
  return NextResponse.json({ ok: true });
}
