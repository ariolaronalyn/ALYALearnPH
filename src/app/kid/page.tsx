"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Pet = {
  id: number;
  petType: string | null;
  petName: string | null;
  stage: "egg" | "baby" | "teen" | "adult";
  happiness: number;
  xp: number;
};

type TodayMission = { id: number; missionDesc: string | null; isCompleted: boolean; starsReward: number };

type Me = {
  id: number;
  name: string;
  avatar: string | null;
  totalStars: number;
  streakDays: number;
  dailyLimitMins: number;
  timeUsedToday: number;
  masteryEligible: Record<string, boolean>;
  pet: Pet | null;
  todayMission: TodayMission | null;
  bedtimeModeEnabled: boolean;
};

const SUBJECTS = [
  { key: "reading", label: "Reading", icon: "📖" },
  { key: "math", label: "Math", icon: "🔢" },
  { key: "writing", label: "Writing", icon: "✏️" },
] as const;

// BP §5.2 — 2 launch pet types. "egg" stage always shows as an egg regardless of type (it
// hasn't visibly hatched into its species yet); baby/teen/adult show the type's emoji.
const PET_EMOJI: Record<string, string> = { dragon: "🐉", firefly: "✨" };
const STAGE_LABEL: Record<Pet["stage"], string> = { egg: "Egg", baby: "Baby", teen: "Teen", adult: "Adult" };

function petMood(happiness: number): string {
  if (happiness >= 80) return "so happy to see you!";
  if (happiness >= 50) return "happy you're here!";
  return "missed you a lot...";
}

function HatchPetCard({ onHatched }: { onHatched: (pet: Pet) => void }) {
  const [petType, setPetType] = useState<"dragon" | "firefly" | null>(null);
  const [petName, setPetName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleHatch(e: React.FormEvent) {
    e.preventDefault();
    if (!petType || !petName.trim()) return;
    setSubmitting(true);
    const res = await fetch("/api/kid/pet/hatch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ petType, petName: petName.trim() }),
    });
    const data = await res.json();
    setSubmitting(false);
    if (res.ok) onHatched(data.pet);
  }

  return (
    <form onSubmit={handleHatch} className="flex flex-col gap-3 rounded-lg border-2 border-dashed border-gray-300 p-4">
      <p className="text-center text-sm font-medium">🥚 Pick your new pet!</p>
      <div className="flex justify-center gap-4">
        {(["dragon", "firefly"] as const).map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setPetType(type)}
            className={[
              "flex flex-col items-center gap-1 rounded-lg border-2 p-3 text-3xl",
              petType === type ? "border-amber-400 bg-amber-50" : "border-gray-300",
            ].join(" ")}
          >
            {PET_EMOJI[type]}
            <span className="text-xs capitalize">{type}</span>
          </button>
        ))}
      </div>
      {petType && (
        <input
          type="text"
          placeholder="Name your pet"
          value={petName}
          onChange={(e) => setPetName(e.target.value)}
          maxLength={50}
          className="rounded border border-gray-300 px-3 py-2 text-center"
        />
      )}
      <button
        type="submit"
        disabled={!petType || !petName.trim() || submitting}
        className="rounded bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
      >
        Hatch!
      </button>
    </form>
  );
}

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

      {me && (
        <div className="flex flex-col items-center gap-1">
          {me.pet ? (
            <>
              <p className="text-6xl">{me.pet.stage === "egg" ? "🥚" : PET_EMOJI[me.pet.petType ?? "dragon"]}</p>
              <p className="text-sm font-medium">
                {me.pet.petName} — {STAGE_LABEL[me.pet.stage]}
              </p>
              <p className="text-xs text-gray-400">{petMood(me.pet.happiness)}</p>
            </>
          ) : (
            <HatchPetCard onHatched={(pet) => setMe((prev) => (prev ? { ...prev, pet } : prev))} />
          )}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-gray-500">Today&apos;s Mission</h2>
        <div
          className={[
            "flex items-center justify-between gap-2 rounded-lg border p-4 text-sm",
            me?.todayMission?.isCompleted ? "border-green-300 bg-green-50" : "border-gray-300",
          ].join(" ")}
        >
          <span>{me?.todayMission?.missionDesc ?? "…"}</span>
          {me?.todayMission?.isCompleted && <span className="text-lg">✅</span>}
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

      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => router.push("/kid/shop")}
          className="flex items-center justify-center gap-2 rounded-lg border border-gray-300 p-3 text-sm font-medium"
        >
          🛍️ Reward Shop
        </button>
        {me?.bedtimeModeEnabled ? (
          <button
            onClick={() => router.push("/kid/bedtime")}
            className="flex items-center justify-center gap-2 rounded-lg border border-indigo-300 bg-indigo-50 p-3 text-sm font-medium text-indigo-900"
          >
            🌙 Bedtime Stories
          </button>
        ) : (
          <button
            className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 p-3 text-sm text-gray-400"
            disabled
            title="Ask a parent to turn on Bedtime Mode"
          >
            🌙 Bedtime Stories
          </button>
        )}
      </div>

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
