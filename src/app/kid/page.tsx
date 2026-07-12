"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Me = {
  id: number;
  name: string;
  avatar: string | null;
  totalStars: number;
  streakDays: number;
  dailyLimitMins: number;
  timeUsedToday: number;
  masteryEligible: Record<string, boolean>;
};

const SUBJECTS = [
  { key: "reading", label: "Reading", icon: "📖" },
  { key: "math", label: "Math", icon: "🔢" },
  { key: "writing", label: "Writing", icon: "✏️" },
] as const;

export default function KidDashboardPage() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [exiting, setExiting] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/kid/me")
      .then((res) => res.json())
      .then((data) => setMe(data));
  }, []);

  async function handleExit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/kid/exit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error?.message ?? "Something went wrong.");
      return;
    }
    router.push("/app");
  }

  const timePct = me ? Math.min(100, Math.round((me.timeUsedToday / Math.max(1, me.dailyLimitMins)) * 100)) : 0;

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Hi {me?.name ?? "…"}!</h1>
          <p className="text-sm text-gray-500">🔥 {me?.streakDays ?? 0}-day streak</p>
        </div>
        <div className="text-xl font-semibold">⭐ {me?.totalStars ?? 0}</div>
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-gray-500">Today&apos;s Mission</h2>
        <div className="rounded-lg border border-dashed border-gray-300 p-4 text-sm text-gray-400">
          Missions arrive in Phase 7.
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {SUBJECTS.map((s) => {
          const eligible = me?.masteryEligible?.[s.key];
          return (
            <button
              key={s.key}
              onClick={() => router.push(eligible ? `/kid/mastery?subject=${s.key}` : `/kid/lesson?subject=${s.key}`)}
              className={[
                "relative flex flex-col items-center gap-1 rounded-lg border p-4 text-3xl",
                eligible ? "border-amber-400 bg-amber-50" : "border-gray-300",
              ].join(" ")}
            >
              {eligible && (
                <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                  🎓 Level Test Ready!
                </span>
              )}
              {s.icon}
              <span className="text-xs font-medium">{s.label}</span>
            </button>
          );
        })}
      </div>

      <button className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 p-3 text-sm text-gray-400" disabled>
        🌙 Bedtime Stories (Phase 8)
      </button>

      <div className="mt-auto flex flex-col gap-1">
        <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
          <div
            className={`h-full ${timePct > 80 ? "bg-amber-500" : "bg-green-500"}`}
            style={{ width: `${timePct}%` }}
          />
        </div>
        <p className="text-center text-xs text-gray-400">
          {me?.timeUsedToday ?? 0} / {me?.dailyLimitMins ?? 30} min today
        </p>
      </div>

      <button type="button" onClick={() => setExiting((v) => !v)} className="self-start text-sm text-gray-500 underline">
        🔒 Parent access
      </button>

      {exiting && (
        <form onSubmit={handleExit} className="flex flex-col gap-3 rounded border border-gray-300 p-4">
          <input
            type="password"
            placeholder="Parent password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded border border-gray-300 px-3 py-2"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" className="rounded bg-black px-4 py-2 text-sm font-medium text-white">
            Exit to Parent Dashboard
          </button>
        </form>
      )}
    </main>
  );
}
