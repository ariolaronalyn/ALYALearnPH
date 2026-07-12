"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

// manual Screen 14 — mastery pass/fail result. Pass: "HUGE celebration... certificate with
// child's name, new level badge awarded." Fail: encouraging, no shame messaging.
function MasteryCompleteInner() {
  const params = useSearchParams();
  const passed = params.get("passed") === "true";
  const score = params.get("score") ?? "0";
  const badgeAwarded = params.get("badgeAwarded") === "true";
  const certificateUrl = params.get("certificateUrl");

  if (!passed) {
    return (
      <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-4xl">💪</p>
        <h1 className="text-2xl font-semibold">So close!</h1>
        <p className="text-gray-500">You scored {score}%. Let&apos;s review a few lessons and try again soon.</p>
        <a href="/kid" className="mt-4 rounded bg-black px-4 py-2 text-sm font-medium text-white">
          Back to dashboard
        </a>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-5xl">🏆</p>
      <h1 className="text-3xl font-semibold">Level Up!</h1>
      <p className="text-gray-500">You scored {score}%!</p>
      {badgeAwarded && <p className="text-lg">🏆 New badge: Level Up!</p>}

      {certificateUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={certificateUrl} alt="Certificate of Achievement" className="w-full rounded-lg border border-gray-200 shadow" />
      )}

      <a href="/kid" className="mt-4 rounded bg-black px-4 py-2 text-sm font-medium text-white">
        Keep learning!
      </a>
    </main>
  );
}

export default function MasteryCompletePage() {
  return (
    <Suspense fallback={null}>
      <MasteryCompleteInner />
    </Suspense>
  );
}
