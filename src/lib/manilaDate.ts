// PM §22.2 — "All times user-facing = Asia/Manila; DB stores UTC." Streak/mission rollover and
// pet happiness both need "what day is it in Manila right now" — no cron infra exists in this
// project (confirmed during the Constitution audit), so these compute reactively off this
// instead of a literal midnight-Manila trigger.
export function manilaToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
}

// Both args are 'YYYY-MM-DD' date-only strings — parsed as UTC midnight so the subtraction
// isn't skewed by the local machine's own timezone.
export function daysBetween(dateStrA: string, dateStrB: string): number {
  const a = new Date(`${dateStrA}T00:00:00Z`).getTime();
  const b = new Date(`${dateStrB}T00:00:00Z`).getTime();
  return Math.round((a - b) / 86_400_000);
}

export function manilaYesterday(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
