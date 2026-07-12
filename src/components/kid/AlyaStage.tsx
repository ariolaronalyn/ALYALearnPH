"use client";

import { motion, type TargetAndTransition, type Transition } from "framer-motion";
import type { AlyaTrigger } from "@/lib/alya";

// manual §11.1 — no real .riv asset exists (needs the Rive design tool, not code); this 2D
// stand-in reacts to the exact same trigger set a real .riv would, so swapping one in later
// only touches this component. manual §11.3 — Seedling-Bloom gets a large stage; Trunk+ shrinks
// to a 64px corner buddy (`compact`).
const EMOJI: Record<AlyaTrigger, string> = {
  idle: "😊",
  wave: "👋",
  point_left: "👈",
  point_right: "👉",
  clap: "👏",
  jump_cheer: "🎉",
  think: "🤔",
  silly_oops: "😅",
  model_trace: "✍️",
  dance: "💃",
  sleep: "😴",
};

const MOTION_VARIANTS: Record<AlyaTrigger, { animate: TargetAndTransition; transition?: Transition }> = {
  idle: { animate: { y: [0, -4, 0] }, transition: { duration: 2, repeat: Infinity } },
  wave: { animate: { rotate: [0, 20, -10, 20, 0] }, transition: { duration: 0.8 } },
  point_left: { animate: { x: [0, -10, 0] }, transition: { duration: 0.6 } },
  point_right: { animate: { x: [0, 10, 0] }, transition: { duration: 0.6 } },
  clap: { animate: { scale: [1, 1.15, 1] }, transition: { duration: 0.4, repeat: 2 } },
  jump_cheer: { animate: { y: [0, -30, 0] }, transition: { duration: 0.5, repeat: 1 } },
  think: { animate: { rotate: [0, -8, 8, 0] }, transition: { duration: 1.5 } },
  silly_oops: { animate: { rotate: [0, -15, 15, -15, 0] }, transition: { duration: 0.5 } },
  model_trace: { animate: { x: [0, 8, 0, 8, 0] }, transition: { duration: 1.2 } },
  dance: { animate: { rotate: [0, 15, -15, 15, 0], y: [0, -10, 0, -10, 0] }, transition: { duration: 1 } },
  sleep: { animate: { scale: [1, 0.95, 1] }, transition: { duration: 2, repeat: Infinity } },
};

export function AlyaStage({
  trigger,
  lineText,
  compact = false,
  whisperMode = false,
}: {
  trigger: AlyaTrigger;
  lineText: string | null;
  compact?: boolean;
  whisperMode?: boolean;
}) {
  const variant = MOTION_VARIANTS[trigger];
  // BP Screen 16 Bedtime Mode / manual §11.1 whisper_mode — no real Rive input to flip here (2D
  // stand-in), so this dims and slows ALYA down instead: same trigger, gentler presentation.
  const transition =
    whisperMode && variant.transition
      ? { ...variant.transition, duration: (variant.transition.duration ?? 1) * 1.6 }
      : variant.transition;

  return (
    <div
      className={compact ? "fixed bottom-4 right-4 z-10 flex flex-col items-end gap-1" : "flex flex-col items-center gap-2"}
      style={whisperMode ? { opacity: 0.7 } : undefined}
    >
      {lineText && (
        <div
          className={[
            "max-w-[220px] rounded-2xl px-3 py-2 text-sm shadow-md ring-1",
            whisperMode ? "bg-indigo-950 text-indigo-100 ring-indigo-800" : "bg-white ring-gray-200",
          ].join(" ")}
        >
          {lineText}
        </div>
      )}
      <motion.div
        key={trigger}
        animate={variant.animate}
        transition={transition}
        className={compact ? "flex h-16 w-16 items-center justify-center rounded-full bg-yellow-100 text-3xl shadow" : "text-6xl"}
      >
        {EMOJI[trigger]}
      </motion.div>
    </div>
  );
}
