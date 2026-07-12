"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { QuestionRenderer } from "@/components/kid/QuestionRenderer";
import { PlayroomQuestionRenderer } from "@/components/kid/PlayroomQuestionRenderer";
import { DragDropRenderer } from "@/components/kid/DragDropRenderer";
import type { RendererQuestion, SubmittedAnswer } from "@/components/kid/rendererTypes";
import { TraceCanvas, type TraceResult } from "@/components/kid/TraceCanvas";
import type { TraceItem } from "@/lib/traceCharacters";
import { useUiMode } from "@/components/ModeProvider";

type RewardClipStory = { id: number; title: string | null; titleFil: string | null; pages: { textEn: string; textFil: string; emoji: string }[] };

type LessonResponse =
  | { available: true; kind: "select"; lessonToken: string; worksheetCode: string; level: number; noFail: boolean; questions: RendererQuestion[] }
  | { available: true; kind: "trace"; worksheetCode: string; level: number; passAccuracy: number; tolerancePx: number; items: TraceItem[] }
  | { available: true; kind: "reward_clip"; story: RewardClipStory }
  | { available: false; message: string };

// PM §9.4 — "repeat request honored up to 3x, then a nudge line plays." There's no explicit
// "repeat" request in this simplified One-Tap-Next scope (see Phase 7 plan) — instead this
// tracks, per subject, how many times in a row the SAME worksheetCode has come back from
// /api/lessons/next (which naturally re-serves the current worksheet until it's passed), so a
// child stuck retrying the same content gets an encouraging nudge instead of silent repetition.
const REPEAT_KEY_PREFIX = "alya_repeat_";

function trackRepeat(subject: string, worksheetCode: string): boolean {
  if (typeof window === "undefined") return false;
  const key = `${REPEAT_KEY_PREFIX}${subject}`;
  const stored = JSON.parse(sessionStorage.getItem(key) ?? "null") as { worksheetCode: string; count: number } | null;
  const count = stored?.worksheetCode === worksheetCode ? stored.count + 1 : 1;
  sessionStorage.setItem(key, JSON.stringify({ worksheetCode, count }));
  return count >= 3;
}

// Phase 8 — "reward_clip" content served by /api/lessons/next (PM §9.4, max 1 per 3
// activities). A lighter view than the bedtime player: no progress submission, just watch and
// return — this is a surprise treat, not scored content.
function RewardClipView({ story }: { story: RewardClipStory }) {
  const [pageIndex, setPageIndex] = useState(0);
  const page = story.pages[pageIndex];
  const isLast = pageIndex + 1 >= story.pages.length;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-amber-50 p-6 text-center">
      <p className="text-sm font-medium text-amber-600">🎁 Surprise clip!</p>
      <p className="text-8xl">{page.emoji}</p>
      <p className="max-w-md text-xl">{page.textEn}</p>
      {isLast ? (
        <a href="/kid" className="rounded-full bg-black px-6 py-3 text-sm font-medium text-white">
          Back to dashboard
        </a>
      ) : (
        <button onClick={() => setPageIndex(pageIndex + 1)} className="rounded-full bg-black px-6 py-3 text-sm font-medium text-white">
          Next →
        </button>
      )}
    </main>
  );
}

function LessonPageInner() {
  const router = useRouter();
  const mode = useUiMode();
  const subject = useSearchParams().get("subject") ?? "reading";
  const [lesson, setLesson] = useState<LessonResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<{ name: string; languagePref: "en" | "fil" } | null>(null);
  const [repeatNudge, setRepeatNudge] = useState(false);

  useEffect(() => {
    fetch(`/api/lessons/next?subject=${subject}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setError(data.error?.message ?? "Something went wrong.");
          return;
        }
        if (data.available && data.kind !== "reward_clip") setRepeatNudge(trackRepeat(subject, data.worksheetCode));
        setLesson(data);
      });
    fetch("/api/kid/me")
      .then((res) => res.json())
      .then((data) => setMe({ name: data.name, languagePref: data.languagePref === "fil" ? "fil" : "en" }));
  }, [subject]);

  async function handleSelectComplete(answers: SubmittedAnswer[]) {
    if (!lesson || !lesson.available || lesson.kind !== "select") return;
    const clientAttemptId = crypto.randomUUID();
    const res = await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lessonToken: lesson.lessonToken, clientAttemptId, answers }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error?.message ?? "Something went wrong.");
      return;
    }
    goToComplete(data);
  }

  async function handleTraceComplete(results: TraceResult[]) {
    const clientAttemptId = crypto.randomUUID();
    const res = await fetch("/api/trace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientAttemptId, subject, results }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error?.message ?? "Something went wrong.");
      return;
    }
    goToComplete(data);
  }

  function goToComplete(data: { starsEarned: number; totalStars: number; passed: boolean; chest?: unknown; missionCompleted?: boolean }) {
    const params = new URLSearchParams({
      stars: String(data.starsEarned),
      totalStars: String(data.totalStars),
      passed: String(data.passed),
    });
    if (data.chest) params.set("chest", JSON.stringify(data.chest));
    if (data.missionCompleted) params.set("missionCompleted", "true");
    router.push(`/kid/complete?${params.toString()}`);
  }

  if (error) {
    return (
      <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-red-600">{error}</p>
        <a href="/kid" className="underline">
          Back to dashboard
        </a>
      </main>
    );
  }

  if (!lesson) return null;

  if (!lesson.available) {
    return (
      <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-lg">{lesson.message}</p>
        <a href="/kid" className="underline">
          Back to dashboard
        </a>
      </main>
    );
  }

  if (lesson.kind === "reward_clip") {
    return <RewardClipView story={lesson.story} />;
  }

  if (lesson.kind === "trace") {
    return (
      <TraceCanvas
        items={lesson.items}
        tolerancePx={lesson.tolerancePx}
        passAccuracy={lesson.passAccuracy}
        childName={me?.name}
        languagePref={me?.languagePref}
        repeatNudge={repeatNudge}
        onComplete={handleTraceComplete}
      />
    );
  }

  const isDragMode = lesson.questions[0]?.mode === "drag-pairs" || lesson.questions[0]?.mode === "drag-collect";

  if (mode === "playroom" && !isDragMode) {
    return (
      <PlayroomQuestionRenderer
        questions={lesson.questions}
        noFail={lesson.noFail}
        childName={me?.name}
        languagePref={me?.languagePref}
        repeatNudge={repeatNudge}
        onComplete={handleSelectComplete}
      />
    );
  }

  return isDragMode ? (
    <DragDropRenderer
      questions={lesson.questions}
      childName={me?.name}
      languagePref={me?.languagePref}
      repeatNudge={repeatNudge}
      onComplete={handleSelectComplete}
    />
  ) : (
    <QuestionRenderer
      questions={lesson.questions}
      noFail={lesson.noFail}
      childName={me?.name}
      languagePref={me?.languagePref}
      repeatNudge={repeatNudge}
      onComplete={handleSelectComplete}
    />
  );
}

export default function LessonPage() {
  return (
    <Suspense fallback={null}>
      <LessonPageInner />
    </Suspense>
  );
}
