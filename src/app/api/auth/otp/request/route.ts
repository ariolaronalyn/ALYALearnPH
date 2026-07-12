import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users, passwordResets } from "@/lib/db/schema";
import { sendOtpEmail } from "@/lib/email";

const requestSchema = z.object({ email: z.string().email() });

export async function POST(req: Request) {
  const parsed = requestSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid email" } }, { status: 400 });
  }
  const { email } = parsed.data;

  const [user] = await db.select().from(users).where(eq(users.email, email));
  if (user) {
    // clear any stale reset rows so attempt-count/lockout tracking starts fresh per request
    await db.delete(passwordResets).where(eq(passwordResets.userId, user.id));

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const otpHash = await bcrypt.hash(otp, 12);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await db.insert(passwordResets).values({ userId: user.id, otpHash, expiresAt });
    await sendOtpEmail(email, otp);
  }

  // Always return ok — don't reveal whether the email exists (manual §5.4 / BP Screen 3).
  return NextResponse.json({ ok: true });
}
