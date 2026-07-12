"use client";

import { useEffect, useState } from "react";

type Child = {
  id: number;
  name: string;
  age: number;
  avatar: string | null;
  hasPin: boolean;
  dailyLimitMins: number;
  plan: string;
  planStatus: string;
  bedtimeModeEnabled: boolean;
};

type PlacementMode = "age" | "manual" | "placement_test";
const SUBJECTS = ["reading", "math", "writing"] as const;

export default function ChildrenPage() {
  const [children, setChildren] = useState<Child[]>([]);
  const [maxChildren, setMaxChildren] = useState(1);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [age, setAge] = useState(4);
  const [dailyLimitMins, setDailyLimitMins] = useState(30);
  const [placementMode, setPlacementMode] = useState<PlacementMode>("age");
  const [manualLevels, setManualLevels] = useState({ reading: 1, math: 1, writing: 1 });
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function refresh() {
    const res = await fetch("/api/children");
    const data = await res.json();
    setChildren(data.children ?? []);
    setMaxChildren(data.maxChildren ?? 1);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    const body: Record<string, unknown> = { name, age, dailyLimitMins, placementMode };
    if (placementMode === "manual") body.manualLevels = manualLevels;
    if (placementMode === "placement_test") body.testLevels = manualLevels;

    const res = await fetch("/api/children", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      setFormError(data.error?.message ?? "Something went wrong.");
      return;
    }
    setName("");
    setAge(4);
    refresh();
  }

  if (loading) return null;

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-8 p-6">
      <h1 className="text-2xl font-semibold">Children</h1>

      <div className="flex flex-col gap-4">
        {children.map((child) => (
          <ChildRow key={child.id} child={child} onChanged={refresh} />
        ))}
        {children.length === 0 && <p className="text-sm text-gray-500">No children yet.</p>}
      </div>

      {children.length < maxChildren ? (
        <form onSubmit={handleAdd} className="flex flex-col gap-3 rounded border border-gray-300 p-4">
          <h2 className="font-medium">Add a child</h2>
          <input
            type="text"
            placeholder="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="rounded border border-gray-300 px-3 py-2"
          />
          <label className="flex items-center gap-2 text-sm">
            Age
            <select
              value={age}
              onChange={(e) => setAge(Number(e.target.value))}
              className="rounded border border-gray-300 px-2 py-1"
            >
              {Array.from({ length: 11 }, (_, i) => i + 2).map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            Daily limit (mins)
            <select
              value={dailyLimitMins}
              onChange={(e) => setDailyLimitMins(Number(e.target.value))}
              className="rounded border border-gray-300 px-2 py-1"
            >
              {[15, 30, 60].map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>

          <fieldset className="flex flex-col gap-1 text-sm">
            <legend className="font-medium">Starting level</legend>
            {(["age", "manual", "placement_test"] as const).map((mode) => (
              <label key={mode} className="flex items-center gap-2">
                <input
                  type="radio"
                  checked={placementMode === mode}
                  onChange={() => setPlacementMode(mode)}
                />
                {mode === "age" && "Start by age (recommended)"}
                {mode === "manual" && "Choose level manually"}
                {mode === "placement_test" && "Placement check result"}
              </label>
            ))}
          </fieldset>

          {placementMode !== "age" && (
            <div className="flex gap-3">
              {SUBJECTS.map((subject) => (
                <label key={subject} className="flex flex-col items-center gap-1 text-xs capitalize">
                  {subject}
                  <select
                    value={manualLevels[subject]}
                    onChange={(e) =>
                      setManualLevels((prev) => ({ ...prev, [subject]: Number(e.target.value) }))
                    }
                    className="rounded border border-gray-300 px-2 py-1"
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}

          {formError && <p className="text-sm text-red-600">{formError}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="rounded bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {submitting ? "Adding…" : "Add child"}
          </button>
        </form>
      ) : (
        <p className="text-sm text-gray-500">
          You've reached your child limit for the current plan.
        </p>
      )}
    </main>
  );
}

function ChildRow({ child, onChanged }: { child: Child; onChanged: () => void }) {
  const [pin, setPin] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [subject, setSubject] = useState<(typeof SUBJECTS)[number]>("reading");
  const [targetLevel, setTargetLevel] = useState(1);
  const [parentPin, setParentPin] = useState("");
  const [newParentPin, setNewParentPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [needsParentPinSetup, setNeedsParentPinSetup] = useState(false);

  async function handleSetPin() {
    setError(null);
    const res = await fetch(`/api/children/${child.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: pin || null }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error?.message ?? "Something went wrong.");
      return;
    }
    setPin("");
    onChanged();
  }

  async function handleToggleBedtime() {
    setError(null);
    const res = await fetch(`/api/children/${child.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bedtimeModeEnabled: !child.bedtimeModeEnabled }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error?.message ?? "Something went wrong.");
      return;
    }
    onChanged();
  }

  async function handleAdjustLevel() {
    setError(null);
    setNeedsParentPinSetup(false);
    const res = await fetch(`/api/children/${child.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ levelAdjustment: { subject, level: targetLevel }, parentPin }),
    });
    const data = await res.json();
    if (!res.ok) {
      if (data.error?.code === "PARENT_PIN_NOT_SET") setNeedsParentPinSetup(true);
      setError(data.error?.message ?? "Something went wrong.");
      return;
    }
    setParentPin("");
    onChanged();
  }

  async function handleSetParentPin() {
    setError(null);
    const res = await fetch("/api/auth/parent-pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: newParentPin }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error?.message ?? "Something went wrong.");
      return;
    }
    setNewParentPin("");
    setNeedsParentPinSetup(false);
  }

  async function handleDelete() {
    setError(null);
    const res = await fetch(`/api/children/${child.id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm: deleteConfirm }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error?.message ?? "Something went wrong.");
      return;
    }
    onChanged();
  }

  return (
    <div className="flex flex-col gap-3 rounded border border-gray-300 p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-medium">
            {child.name} <span className="text-gray-400">· age {child.age}</span>
          </p>
          <p className="text-xs text-gray-500">
            {child.plan} ({child.planStatus}) · {child.dailyLimitMins} min/day
          </p>
        </div>
        <a href={`/app/children/${child.id}`} className="text-sm text-indigo-600 underline">
          View Progress →
        </a>
      </div>

      <div className="flex items-center gap-2 text-sm">
        <span>🌙 Bedtime Mode: {child.bedtimeModeEnabled ? "on" : "off"}</span>
        <button onClick={handleToggleBedtime} className="rounded border border-gray-300 px-2 py-1 text-xs">
          {child.bedtimeModeEnabled ? "Turn off" : "Turn on"}
        </button>
      </div>

      <div className="flex items-center gap-2 text-sm">
        <span>PIN: {child.hasPin ? "set" : "none"}</span>
        <input
          type="text"
          inputMode="numeric"
          maxLength={4}
          placeholder="new 4-digit PIN (blank clears)"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          className="rounded border border-gray-300 px-2 py-1"
        />
        <button onClick={handleSetPin} className="rounded border border-gray-300 px-2 py-1 text-xs">
          Save PIN
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>Adjust level:</span>
        <select value={subject} onChange={(e) => setSubject(e.target.value as typeof subject)} className="rounded border border-gray-300 px-2 py-1">
          {SUBJECTS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select value={targetLevel} onChange={(e) => setTargetLevel(Number(e.target.value))} className="rounded border border-gray-300 px-2 py-1">
          {[1, 2, 3, 4, 5, 6, 7].map((lvl) => (
            <option key={lvl} value={lvl}>
              {lvl}
            </option>
          ))}
        </select>
        <input
          type="password"
          placeholder="parent PIN"
          value={parentPin}
          onChange={(e) => setParentPin(e.target.value)}
          className="w-24 rounded border border-gray-300 px-2 py-1"
        />
        <button onClick={handleAdjustLevel} className="rounded border border-gray-300 px-2 py-1 text-xs">
          Apply
        </button>
      </div>

      {needsParentPinSetup && (
        <div className="flex items-center gap-2 text-sm">
          <span>No parent PIN set yet:</span>
          <input
            type="password"
            placeholder="new 4-digit parent PIN"
            value={newParentPin}
            onChange={(e) => setNewParentPin(e.target.value)}
            className="rounded border border-gray-300 px-2 py-1"
          />
          <button onClick={handleSetParentPin} className="rounded border border-gray-300 px-2 py-1 text-xs">
            Set parent PIN
          </button>
        </div>
      )}

      <div className="flex items-center gap-2 text-sm">
        <span>Delete:</span>
        <input
          type="text"
          placeholder='Type "DELETE"'
          value={deleteConfirm}
          onChange={(e) => setDeleteConfirm(e.target.value)}
          className="rounded border border-gray-300 px-2 py-1"
        />
        <button onClick={handleDelete} className="rounded border border-red-400 px-2 py-1 text-xs text-red-600">
          Delete
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
