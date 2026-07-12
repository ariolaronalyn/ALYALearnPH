"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";

type ChestResult =
  | { kind: "stars"; amount: number; rarity: "common" | "rare" | "legendary" }
  | { kind: "item"; itemCode: string; name: string; icon: string; rarity: "common" | "rare" | "legendary" };

const RARITY_LABEL: Record<ChestResult["rarity"], string> = { common: "Common", rare: "✨ Rare!", legendary: "🌟 LEGENDARY!" };

// BP Screen 13 — "Mystery chest opens after every lesson." Tap-to-reveal so the celebration
// is a deliberate beat, not something that just flashes on-page-load.
function ChestReveal({ chest }: { chest: ChestResult }) {
  const [opened, setOpened] = useState(false);

  return (
    <div className="flex flex-col items-center gap-2">
      <AnimatePresence mode="wait">
        {!opened ? (
          <motion.button
            key="closed"
            type="button"
            onClick={() => setOpened(true)}
            animate={{ rotate: [0, -3, 3, -3, 0] }}
            transition={{ duration: 1.4, repeat: Infinity }}
            className="text-6xl"
            aria-label="Open mystery chest"
          >
            🎁
          </motion.button>
        ) : (
          <motion.div
            key="open"
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 16 }}
            className="flex flex-col items-center gap-1"
          >
            <p className="text-5xl">{chest.kind === "stars" ? "⭐" : chest.icon}</p>
            <p className="text-lg font-semibold">{chest.kind === "stars" ? `+${chest.amount} bonus stars!` : chest.name}</p>
            <p className="text-xs font-medium text-amber-600">{RARITY_LABEL[chest.rarity]}</p>
          </motion.div>
        )}
      </AnimatePresence>
      {!opened && <p className="text-xs text-gray-400">Tap to open!</p>}
    </div>
  );
}

function CompletePageInner() {
  const params = useSearchParams();
  const stars = params.get("stars") ?? "0";
  const totalStars = params.get("totalStars") ?? "0";
  const passed = params.get("passed") === "true";
  const missionCompleted = params.get("missionCompleted") === "true";
  const chestParam = params.get("chest");
  const chest: ChestResult | null = chestParam ? JSON.parse(chestParam) : null;

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-4xl">{passed ? "🎉" : "💪"}</p>
      <h1 className="text-2xl font-semibold">{passed ? "Great job!" : "So close!"}</h1>
      <p className="text-lg">
        +{stars} ⭐ earned <span className="text-sm text-gray-500">(total: {totalStars})</span>
      </p>
      {missionCompleted && <p className="text-sm font-medium text-green-600">✅ Today&apos;s mission complete!</p>}
      {!passed && <p className="text-sm text-gray-500">Let&apos;s review a few lessons and try again soon.</p>}

      {chest && <ChestReveal chest={chest} />}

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
