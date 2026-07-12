"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MasteryTestRunner } from "@/components/kid/MasteryTestRunner";
import type { RendererQuestion, SubmittedAnswer } from "@/components/kid/rendererTypes";

type MasteryResponse = { available: true; masteryToken: string; level: number; questions: RendererQuestion[] };

function MasteryPageInner() {
  const router = useRouter();
  const subject = useSearchParams().get("subject") ?? "reading";
  const [test, setTest] = useState<MasteryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [languagePref, setLanguagePref] = useState<"en" | "fil">("en");

  useEffect(() => {
    fetch(`/api/mastery/next?subject=${subject}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setError(data.error?.message ?? "Something went wrong.");
          return;
        }
        setTest(data);
      });
    fetch("/api/kid/me")
      .then((res) => res.json())
      .then((data) => setLanguagePref(data.languagePref === "fil" ? "fil" : "en"));
  }, [subject]);

  async function handleComplete(answers: SubmittedAnswer[]) {
    if (!test) return;
    const clientAttemptId = crypto.randomUUID();
    const res = await fetch("/api/mastery/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ masteryToken: test.masteryToken, clientAttemptId, answers }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error?.message ?? "Something went wrong.");
      return;
    }
    const params = new URLSearchParams({
      passed: String(data.passed),
      score: String(data.score),
      subject,
      level: String(test.level),
      badgeAwarded: String(data.badgeAwarded),
      certificateUrl: data.certificateUrl ?? "",
    });
    router.push(`/kid/mastery/complete?${params.toString()}`);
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

  if (!test) return null;

  return <MasteryTestRunner questions={test.questions} languagePref={languagePref} onComplete={handleComplete} />;
}

export default function MasteryPage() {
  return (
    <Suspense fallback={null}>
      <MasteryPageInner />
    </Suspense>
  );
}
