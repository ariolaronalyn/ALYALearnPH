import { NextResponse } from "next/server";
import { and, eq, gte } from "drizzle-orm";
import { db } from "@/lib/db";
import { badges, children, childTraceLogs, sessionsLog } from "@/lib/db/schema";
import { requireParentSession } from "@/lib/requireParent";
import { getCurrentProgressRow } from "@/lib/currentProgress";
import { getCanDoStatus } from "@/lib/canDoChecklist";
import { currentMilestoneTip } from "@/content/milestoneTips";
import { manilaToday, manilaYesterday } from "@/lib/manilaDate";
import type { Subject } from "@/lib/placement";

const SUBJECTS: Subject[] = ["reading", "math", "writing"];

function lastNDays(n: number): string[] {
  const days: string[] = [];
  let day = manilaToday();
  for (let i = 0; i < n; i++) {
    days.push(day);
    day = manilaYesterday(day);
  }
  return days.reverse();
}

// BP Screen 6 — Progress Dashboard (per child), consolidated into one call like /api/kid/me.
export async function GET(req: Request, { params }: { params: { childId: string } }) {
  const parent = await requireParentSession();
  if (!parent) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Parent login required." } }, { status: 401 });
  }

  const childId = Number(params.childId);
  const [child] = await db.select().from(children).where(eq(children.id, childId));
  if (!child || child.parentId !== parent.parentId || child.archivedAt) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Child not found." } }, { status: 404 });
  }

  const currentLevels: Record<string, unknown> = {};
  const canDo: Record<string, unknown> = {};
  const levelSuggestions: { subject: Subject; suggestion: string; level: number }[] = [];
  for (const subject of SUBJECTS) {
    const row = await getCurrentProgressRow(childId, subject);
    currentLevels[subject] = row ? { level: row.level, worksheetCode: row.worksheetCode, worksheetStatus: row.worksheetStatus } : null;
    canDo[subject] = await getCanDoStatus(childId, subject);
    if (row?.suggestionPending && row.suggestionPending !== "none") {
      levelSuggestions.push({ subject, suggestion: row.suggestionPending, level: row.level });
    }
  }

  const days = lastNDays(7);
  const sessionsInWindow = await db
    .select()
    .from(sessionsLog)
    .where(and(eq(sessionsLog.childId, childId), gte(sessionsLog.sessionDate, days[0])));
  const minutesByDay = new Map(sessionsInWindow.map((s) => [s.sessionDate, s.minutesSpent ?? 0]));
  const weeklyMinutes = days.map((d) => ({ date: d, minutes: minutesByDay.get(d) ?? 0 }));

  const days30 = lastNDays(30);
  const activeDaySet = new Set(sessionsInWindow.filter((s) => (s.minutesSpent ?? 0) > 0 || (s.worksheetsDone ?? 0) > 0).map((s) => s.sessionDate));
  const sessions30 = await db
    .select()
    .from(sessionsLog)
    .where(and(eq(sessionsLog.childId, childId), gte(sessionsLog.sessionDate, days30[0])));
  for (const s of sessions30) {
    if ((s.minutesSpent ?? 0) > 0 || (s.worksheetsDone ?? 0) > 0) activeDaySet.add(s.sessionDate);
  }
  const streakCalendar = days30.map((d) => ({ date: d, active: activeDaySet.has(d) }));

  const earnedBadges = await db.select().from(badges).where(eq(badges.childId, childId));

  // Motor trend (BP §1.4.1) — AVG(accuracy) grouped by month, comparing the last 2 present.
  const sixtyDaysAgo = new Date(Date.now() - 60 * 86_400_000);
  const traceLogs = await db.select().from(childTraceLogs).where(and(eq(childTraceLogs.childId, childId), gte(childTraceLogs.createdAt, sixtyDaysAgo)));
  const byMonth = new Map<string, number[]>();
  for (const log of traceLogs) {
    if (!log.createdAt || log.accuracy == null) continue;
    const key = `${log.createdAt.getUTCFullYear()}-${log.createdAt.getUTCMonth()}`;
    if (!byMonth.has(key)) byMonth.set(key, []);
    byMonth.get(key)!.push(log.accuracy);
  }
  const months = Array.from(byMonth.keys()).sort();
  const avg = (nums: number[]) => Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
  const motorTrend =
    months.length >= 2
      ? { previousMonthAvg: avg(byMonth.get(months[months.length - 2])!), currentMonthAvg: avg(byMonth.get(months[months.length - 1])!) }
      : months.length === 1
        ? { previousMonthAvg: null, currentMonthAvg: avg(byMonth.get(months[0])!) }
        : null;

  return NextResponse.json({
    child: { id: child.id, name: child.name, age: child.age },
    currentLevels,
    weeklyMinutes,
    streakCalendar,
    badges: earnedBadges,
    canDoChecklist: canDo,
    levelSuggestions,
    milestoneTip: currentMilestoneTip(child.age),
    motorTrend,
  });
}
