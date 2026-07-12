"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

// manual Screen 13, minimal — mystery chest/cliffhanger UI lands in Phase 6/7.
function CompletePageInner() {
  const params = useSearchParams();
  const stars = params.get("stars") ?? "0";
  const totalStars = params.get("totalStars") ?? "0";
  const passed = params.get("passed") === "true";

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-4xl">{passed ? "🎉" : "💪"}</p>
      <h1 className="text-2xl font-semibold">{passed ? "Great job!" : "So close!"}</h1>
      <p className="text-lg">
        +{stars} ⭐ earned <span className="text-sm text-gray-500">(total: {totalStars})</span>
      </p>
      {!passed && <p className="text-sm text-gray-500">Let&apos;s review a few lessons and try again soon.</p>}
      <a href="/kid" className="mt-4 rounded bg-black px-4 py-2 text-sm font-medium text-white">
        Keep learning!
      </a>
    </main>
  );
}

export default function CompletePage() {
  return (
    <Suspense fallback={null}>
      <CompletePageInner />
    </Suspense>
  );
}
