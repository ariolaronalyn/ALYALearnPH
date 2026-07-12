import { NextResponse } from "next/server";
import { z } from "zod";
import { requireKidSession } from "@/lib/requireKid";
import { recordDailyActivity } from "@/lib/sessionsLog";

const schema = z.object({ storyId: z.number().int(), minutesSpent: z.number().int().min(0).max(120) });

// BP Screen 16 — logs a bedtime session into sessions_log (existed since Phase 1, unused until
// Phase 8) so the parent's "memory card" and Phase 9's weekly chart/streak calendar have real
// data. Upserts today's row via recordDailyActivity rather than blind-inserting.
export async function POST(req: Request) {
  const child = await requireKidSession();
  if (!child) {
    return NextResponse.json({ error: { code: "NO_SESSION", message: "No kid session." } }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid input" } }, { status: 400 });
  }
  const { minutesSpent } = parsed.data;

  await recordDailyActivity(child.id, { minutesSpent });

  return NextResponse.json({ ok: true });
}
