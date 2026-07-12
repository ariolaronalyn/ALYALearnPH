import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { children } from "@/lib/db/schema";
import { requireParentSession } from "@/lib/requireParent";
import { signKidSession } from "@/lib/kidSession";

const schema = z.object({ childId: z.number().int(), pin: z.string().optional() });

const KID_SESSION_MAX_AGE_SECONDS = 12 * 60 * 60;

export async function POST(req: Request) {
  const parent = await requireParentSession();
  if (!parent) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Parent login required." } }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid input" } }, { status: 400 });
  }
  const { childId, pin } = parsed.data;

  const [child] = await db.select().from(children).where(eq(children.id, childId));
  if (!child || child.parentId !== parent.parentId || child.archivedAt) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Child not found." } }, { status: 404 });
  }

  // manual §5.3 — the child PIN gates profile SWITCHING only.
  if (child.pin) {
    if (!pin || !(await bcrypt.compare(pin, child.pin))) {
      return NextResponse.json({ error: { code: "PIN_INVALID", message: "Incorrect PIN." } }, { status: 401 });
    }
  }

  const token = await signKidSession({ childId: child.id, parentId: parent.parentId });

  const res = NextResponse.json({ ok: true });
  res.cookies.set("kid_session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: KID_SESSION_MAX_AGE_SECONDS,
  });
  return res;
}
