import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { requireParentSession } from "@/lib/requireParent";

const schema = z.object({ password: z.string().min(1) });

// manual §5.3 — exiting kid mode to the parent layer always re-prompts the parent password.
export async function POST(req: Request) {
  const parent = await requireParentSession();
  if (!parent) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Parent login required." } }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid input" } }, { status: 400 });
  }

  const [parentUser] = await db.select().from(users).where(eq(users.id, parent.parentId));
  if (!parentUser.passwordHash) {
    // Google-only parent accounts — deferred, same treatment as the Google-linking
    // confirmation screen in Phase 1. Flagging rather than silently mis-handling it.
    return NextResponse.json(
      {
        error: {
          code: "PASSWORD_EXIT_UNSUPPORTED",
          message: "Password exit isn't available yet for Google-only accounts.",
        },
      },
      { status: 400 }
    );
  }

  const valid = await bcrypt.compare(parsed.data.password, parentUser.passwordHash);
  if (!valid) {
    return NextResponse.json({ error: { code: "PASSWORD_INVALID", message: "Incorrect password." } }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set("kid_session", "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
