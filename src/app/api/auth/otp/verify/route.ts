import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { eq, desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { users, passwordResets } from "@/lib/db/schema";

const verifySchema = z.object({
  email: z.string().email(),
  otp: z.string().length(6),
  newPassword: z.string().min(8).max(255),
});

const MAX_ATTEMPTS = 3;
const LOCKOUT_MS = 30 * 60 * 1000;

export async function POST(req: Request) {
  const parsed = verifySchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid input" } }, { status: 400 });
  }
  const { email, otp, newPassword } = parsed.data;

  const [user] = await db.select().from(users).where(eq(users.email, email));
  if (!user) {
    return NextResponse.json({ error: { code: "OTP_INVALID", message: "Invalid or expired code." } }, { status: 400 });
  }

  const [reset] = await db
    .select()
    .from(passwordResets)
    .where(eq(passwordResets.userId, user.id))
    .orderBy(desc(passwordResets.createdAt))
    .limit(1);

  if (!reset) {
    return NextResponse.json({ error: { code: "OTP_INVALID", message: "Invalid or expired code." } }, { status: 400 });
  }

  if (reset.lockedUntil && reset.lockedUntil.getTime() > Date.now()) {
    return NextResponse.json(
      { error: { code: "OTP_LOCKED", message: "Too many attempts. Try again in 30 minutes." } },
      { status: 429 }
    );
  }

  if (reset.expiresAt.getTime() < Date.now()) {
    return NextResponse.json({ error: { code: "OTP_EXPIRED", message: "This code has expired." } }, { status: 400 });
  }

  const valid = await bcrypt.compare(otp, reset.otpHash);
  if (!valid) {
    const attemptCount = reset.attemptCount + 1;
    const lockedUntil = attemptCount >= MAX_ATTEMPTS ? new Date(Date.now() + LOCKOUT_MS) : null;
    await db
      .update(passwordResets)
      .set({ attemptCount, lockedUntil })
      .where(eq(passwordResets.id, reset.id));

    if (lockedUntil) {
      return NextResponse.json(
        { error: { code: "OTP_LOCKED", message: "Too many attempts. Try again in 30 minutes." } },
        { status: 429 }
      );
    }
    return NextResponse.json({ error: { code: "OTP_INVALID", message: "Invalid or expired code." } }, { status: 400 });
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await db.update(users).set({ passwordHash }).where(eq(users.id, user.id));
  await db.delete(passwordResets).where(eq(passwordResets.userId, user.id));

  return NextResponse.json({ ok: true });
}
