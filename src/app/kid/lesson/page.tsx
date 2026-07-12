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

type LessonResponse =
  | { available: true; kind: "select"; lessonToken: string; worksheetCode: string; level: number; noFail: boolean; questions: RendererQuestion[] }
  | { available: true; kind: "trace"; worksheetCode: string; level: number; passAccuracy: number; tolerancePx: number; items: TraceItem[] }
  | { available: false; message: string };

function LessonPageInner() {
  const router = useRouter();
  const mode = useUiMode();
  const subject = useSearchParams().get("subject") ?? "reading";
  const [lesson, setLesson] = useState<LessonResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<{ name: string; languagePref: "en" | "fil" } | null>(null);

  useEffect(() => {
    fetch(`/api/lessons/next?subject=${subject}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setError(data.error?.message ?? "Something went wrong.");
          return;
        }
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

  function goToComplete(data: { starsEarned: number; totalStars: number; passed: boolean }) {
    const params = new URLSearchParams({
      stars: String(data.starsEarned),
      totalStars: String(data.totalStars),
      passed: String(data.passed),
    });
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

  if (lesson.kind === "trace") {
    return (
      <TraceCanvas
        items={lesson.items}
        tolerancePx={lesson.tolerancePx}
        passAccuracy={lesson.passAccuracy}
        childName={me?.name}
        languagePref={me?.languagePref}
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
        onComplete={handleSelectComplete}
      />
    );
  }

  return isDragMode ? (
    <DragDropRenderer questions={lesson.questions} childName={me?.name} languagePref={me?.languagePref} onComplete={handleSelectComplete} />
  ) : (
    <QuestionRenderer
      questions={lesson.questions}
      noFail={lesson.noFail}
      childName={me?.name}
      languagePref={me?.languagePref}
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
