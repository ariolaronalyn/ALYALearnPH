"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

type CurrentLevel = { level: number; worksheetCode: string; worksheetStatus: string } | null;
type CanDoItem = { outcome_code: string; desc_en: string; desc_fil: string; level: number; done: boolean };
type Suggestion = { subject: string; suggestion: "move_up" | "review_down"; level: number };
type Badge = { id: number; badgeCode: string; badgeName: string; badgeIcon: string; earnedAt: string };

type Dashboard = {
  child: { id: number; name: string; age: number };
  currentLevels: Record<string, CurrentLevel>;
  weeklyMinutes: { date: string; minutes: number }[];
  streakCalendar: { date: string; active: boolean }[];
  badges: Badge[];
  canDoChecklist: Record<string, CanDoItem[]>;
  levelSuggestions: Suggestion[];
  milestoneTip: { text_en: string; text_fil: string };
  motorTrend: { previousMonthAvg: number | null; currentMonthAvg: number } | null;
};

const SUBJECT_LABEL: Record<string, string> = { reading: "Reading", math: "Math", writing: "Writing" };
const SUGGESTION_TEXT: Record<string, string> = {
  move_up: "Breezing through — try the next level's placement check?",
  review_down: "A quick review of the current level might help.",
};

export default function ChildProgressDashboardPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<Dashboard | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function load() {
    fetch(`/api/parent/dashboard/${params.id}`)
      .then((res) => res.json())
      .then((d) => setData(d));
  }

  useEffect(load, [params.id]);

  async function respondToSuggestion(subject: string, action: "approve" | "dismiss") {
    setMessage(null);
    const res = await fetch("/api/parent/suggestions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ childId: Number(params.id), subject, action }),
    });
    const result = await res.json();
    if (!res.ok) {
      setMessage(result.error?.message ?? "Something went wrong.");
      return;
    }
    setMessage(action === "approve" ? "Level updated!" : "Suggestion dismissed.");
    load();
  }

  if (!data) return null;

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold">{data.child.name}&apos;s Progress</h1>

      {message && <p className="rounded bg-amber-50 p-2 text-center text-sm text-amber-700">{message}</p>}

      <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm">
        💡 <strong>Milestone tip:</strong> {data.milestoneTip.text_en}
        <br />
        <span className="text-indigo-600">{data.milestoneTip.text_fil}</span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {Object.entries(data.currentLevels).map(([subject, level]) => (
          <div key={subject} className="rounded-lg border border-gray-300 p-3 text-center">
            <p className="text-xs text-gray-500">{SUBJECT_LABEL[subject]}</p>
            <p className="text-lg font-semibold">{level ? `Level ${level.level}` : "—"}</p>
            <p className="text-xs text-gray-400">{level?.worksheetCode}</p>
            <a
              href={level ? `/api/certificate?childId=${data.child.id}&subject=${subject}&level=${level.level}` : "#"}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-block text-xs text-indigo-600 underline"
            >
              Share 🎉
            </a>
          </div>
        ))}
      </div>

      {data.levelSuggestions.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-medium text-gray-500">Level suggestions</h2>
          {data.levelSuggestions.map((s) => (
            <div key={s.subject} className="flex items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
              <span>
                <strong>{SUBJECT_LABEL[s.subject]}:</strong> {SUGGESTION_TEXT[s.suggestion]}
              </span>
              <span className="flex gap-1">
                <button onClick={() => respondToSuggestion(s.subject, "approve")} className="rounded bg-black px-2 py-1 text-xs text-white">
                  Approve
                </button>
                <button onClick={() => respondToSuggestion(s.subject, "dismiss")} className="rounded border border-gray-300 px-2 py-1 text-xs">
                  Dismiss
                </button>
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-gray-500">This week (minutes/day)</h2>
        <div className="h-40 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.weeklyMinutes}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tickFormatter={(d) => d.slice(5)} fontSize={10} />
              <YAxis fontSize={10} />
              <Tooltip />
              <Bar dataKey="minutes" fill="#7C5CFF" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-gray-500">Streak (last 30 days)</h2>
        <div className="grid grid-cols-10 gap-1">
          {data.streakCalendar.map((d) => (
            <div key={d.date} title={d.date} className={`h-4 w-4 rounded-sm ${d.active ? "bg-green-500" : "bg-gray-200"}`} />
          ))}
        </div>
      </div>

      {data.motorTrend && (
        <div className="rounded-lg border border-gray-300 p-3 text-sm">
          ✍️ <strong>Motor trend:</strong>{" "}
          {data.motorTrend.previousMonthAvg !== null
            ? `Tracing accuracy went from ${data.motorTrend.previousMonthAvg}% to ${data.motorTrend.currentMonthAvg}% — ${data.motorTrend.currentMonthAvg >= data.motorTrend.previousMonthAvg ? "pencil grip maturing!" : "keep practicing!"}`
            : `Tracing accuracy this month: ${data.motorTrend.currentMonthAvg}%`}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-gray-500">Badges earned</h2>
        <div className="flex flex-wrap gap-2">
          {data.badges.map((b) => (
            <div key={b.id} title={b.badgeName} className="flex flex-col items-center gap-1 rounded-lg border border-gray-300 p-2 text-2xl">
              {b.badgeIcon}
              <span className="text-[10px] text-gray-500">{b.badgeName}</span>
            </div>
          ))}
          {data.badges.length === 0 && <p className="text-sm text-gray-400">No badges yet.</p>}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-gray-500">Can-do checklist</h2>
        {Object.entries(data.canDoChecklist).map(([subject, items]) => (
          <div key={subject} className="flex flex-col gap-1">
            <p className="text-xs font-medium uppercase text-gray-400">{SUBJECT_LABEL[subject]}</p>
            {items.map((item) => (
              <div key={item.outcome_code} className="flex items-center gap-2 text-sm">
                <span>{item.done ? "✔️" : "◻️"}</span>
                <span className={item.done ? "" : "text-gray-400"}>{item.desc_en}</span>
              </div>
            ))}
          </div>
        ))}
      </div>

      <a href="/app/children" className="mt-auto text-center text-sm text-gray-500 underline">
        Back to children
      </a>
    </main>
  );
}
