"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { springs } from "@/lib/motion";

export type KidButtonColor = "coral" | "sunny" | "teal" | "violet" | "pink" | "sky";

// UI Manual §4 <KidButton> — squash on press (spring back), 200ms rage-tap lockout.
// state:"wrong" is an amber wiggle — colors are NEVER red for a wrong answer (§1.2, §12.6).
export function KidButton({
  color,
  label,
  icon,
  size = "normal",
  state = "idle",
  onPress,
  disabled,
}: {
  color: KidButtonColor;
  label?: string;
  icon?: React.ReactNode;
  size?: "normal" | "hero";
  state?: "idle" | "correct" | "wrong";
  onPress: () => void;
  disabled?: boolean;
}) {
  const [locked, setLocked] = useState(false);

  function handleTap() {
    if (locked || disabled) return;
    setLocked(true);
    setTimeout(() => setLocked(false), 200);
    onPress();
  }

  const animate = state === "wrong" ? { x: [0, -6, 6, -6, 6, 0] } : { x: 0 };
  const transition = state === "wrong" ? { duration: 0.25 } : springs.pop;

  return (
    <motion.button
      type="button"
      onClick={handleTap}
      disabled={disabled}
      whileTap={{ scale: 0.92 }}
      animate={animate}
      transition={transition}
      style={{
        minWidth: "var(--target-min)",
        minHeight: "var(--target-min)",
        borderRadius: "var(--radius-btn)",
        fontSize: "var(--btn-size)",
        backgroundColor: `var(--${color})`,
        boxShadow: "0 4px 0 rgba(0,0,0,0.18)",
        transform: size === "hero" ? "scale(1.15)" : undefined,
      }}
      className={[
        "flex items-center justify-center gap-2 px-6 font-semibold text-white ring-offset-2",
        state === "correct" ? "ring-4 ring-[var(--teal)]" : "",
        state === "wrong" ? "ring-4 ring-[var(--sunny)]" : "",
      ].join(" ")}
    >
      {icon}
      {label && <span>{label}</span>}
    </motion.button>
  );
}
