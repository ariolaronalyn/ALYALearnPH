"use client";

import { useEffect, useRef, useState } from "react";
import { useAlya } from "@/lib/alya";
import { AlyaStage } from "@/components/kid/AlyaStage";

type StoryListItem = {
  id: number;
  title: string | null;
  titleFil: string | null;
  category: string;
  durationMins: number | null;
  unlocked: boolean;
};

type StoryPage = { textEn: string; textFil: string; emoji: string; audioUrlEn?: string; audioUrlFil?: string };
type StoryDetail = { id: number; title: string | null; titleFil: string | null; durationMins: number | null; pages: StoryPage[] };

// reward_clip stories are earned surprises served elsewhere (One-Tap-Next), not something a
// child deliberately browses to at bedtime.
const BEDTIME_CATEGORIES = ["learning", "bedtime", "alamat", "values", "bayani", "singalong", "animals"];

// BP Screen 16 — Bedtime Mode. Kid-facing picker only ever lists stories this child can
// actually access (free or already purchased) — no locked/padlocked entries, per the
// Handbook's "no padlocks in kid mode" Constitution rule.
export default function BedtimePage() {
  const [me, setMe] = useState<{ name: string; languagePref: "en" | "fil" } | null>(null);
  const [stories, setStories] = useState<StoryListItem[] | null>(null);
  const [selected, setSelected] = useState<StoryDetail | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const startTimeRef = useRef<number>(0);
  const { trigger, lineText, fire } = useAlya(me?.languagePref ?? "en");

  useEffect(() => {
    fetch("/api/kid/me")
      .then((res) => res.json())
      .then((data) => setMe({ name: data.name, languagePref: data.languagePref === "fil" ? "fil" : "en" }));
    fetch("/api/stories")
      .then((res) => res.json())
      .then((data) => setStories(data.stories ?? []));
  }, []);

  const lang = me?.languagePref ?? "en";

  useEffect(() => {
    if (!selected) return;
    const page = selected.pages[pageIndex];
    if (!page) return;
    const url = lang === "fil" ? page.audioUrlFil : page.audioUrlEn;
    if (!url) return;
    const audio = new Audio(url);
    audio.volume = 0.7; // whisper mode — quieter narration for bedtime
    audio.play().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, pageIndex]);

  async function handleSelectStory(id: number) {
    const res = await fetch(`/api/stories/${id}`);
    const data = await res.json();
    if (!res.ok) return;
    setSelected(data.story);
    setPageIndex(0);
    setFinished(false);
    startTimeRef.current = Date.now();
    fire("session_start", { childName: me?.name });
  }

  function handleNext() {
    if (!selected) return;
    if (pageIndex + 1 < selected.pages.length) {
      setPageIndex(pageIndex + 1);
      return;
    }
    const minutesSpent = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 60_000));
    fire("session_end", { childName: me?.name });
    fetch("/api/kid/bedtime/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storyId: selected.id, minutesSpent }),
    });
    setFinished(true);
  }

  if (!selected) {
    const visible = (stories ?? []).filter((s) => s.unlocked && BEDTIME_CATEGORIES.includes(s.category));
    return (
      <main className="min-h-screen bg-indigo-950 p-6 text-indigo-50">
        <h1 className="mb-4 text-2xl font-semibold">🌙 Bedtime Stories</h1>
        <div className="grid grid-cols-2 gap-3">
          {visible.map((s) => (
            <button
              key={s.id}
              onClick={() => handleSelectStory(s.id)}
              className="flex flex-col items-center gap-1 rounded-lg bg-indigo-900 p-4"
            >
              <span className="text-3xl">📖</span>
              <span className="text-sm font-medium">{lang === "fil" ? s.titleFil : s.title}</span>
              <span className="text-xs text-indigo-300">{s.durationMins} min</span>
            </button>
          ))}
          {stories && visible.length === 0 && (
            <p className="col-span-2 text-sm text-indigo-300">No stories unlocked yet. Ask a parent!</p>
          )}
        </div>
        <a href="/kid" className="mt-6 inline-block text-sm text-indigo-300 underline">
          Back to dashboard
        </a>
      </main>
    );
  }

  if (finished) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-indigo-950 p-6 text-center text-indigo-50">
        <p className="text-4xl">🌙</p>
        <h1 className="text-2xl font-semibold">Goodnight, {me?.name}!</h1>
        <a href="/kid" className="rounded bg-indigo-100 px-4 py-2 text-sm font-medium text-indigo-900">
          Back to dashboard
        </a>
      </main>
    );
  }

  const page = selected.pages[pageIndex];

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-indigo-950 p-6 text-center text-indigo-50">
      <p className="text-8xl">{page.emoji}</p>
      <p className="max-w-md text-xl">{lang === "fil" ? page.textFil : page.textEn}</p>
      <button onClick={handleNext} className="rounded-full bg-indigo-100 px-6 py-3 text-sm font-medium text-indigo-900">
        {pageIndex + 1 < selected.pages.length ? "Next →" : "The End 🌙"}
      </button>
      <AlyaStage trigger={trigger} lineText={lineText} compact whisperMode />
    </main>
  );
}
