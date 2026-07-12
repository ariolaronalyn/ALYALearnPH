import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { requireParentSession } from "@/lib/requireParent";

const schema = z.object({ pin: z.string().regex(/^\d{4}$/, "PIN must be 4 digits") });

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

  const parentPin = await bcrypt.hash(parsed.data.pin, 12);
  await db.update(users).set({ parentPin }).where(eq(users.id, parent.parentId));

  return NextResponse.json({ ok: true });
}
