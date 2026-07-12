"use client";

import { motion } from "framer-motion";
import { springs } from "@/lib/motion";

// UI Manual §4 <OneTapNextBubble> — hero CTA, 96px+ pill, gentle bounce loop, auto-focus.
// In Playroom, this bubble IS the navigation model (§2.1: "Flow = One-Tap Next bubble only").
export function OneTapNextBubble({ onPress }: { onPress: () => void }) {
  return (
    <motion.button
      type="button"
      autoFocus
      onClick={onPress}
      animate={{ y: [0, -8, 0] }}
      transition={{ ...springs.bounce, duration: 1.2, repeat: Infinity }}
      whileTap={{ scale: 0.92 }}
      className="flex h-24 w-24 items-center justify-center rounded-full text-4xl text-white shadow-lg"
      style={{ backgroundColor: "var(--coral)" }}
      aria-label="Next"
    >
      👉
    </motion.button>
  );
}
