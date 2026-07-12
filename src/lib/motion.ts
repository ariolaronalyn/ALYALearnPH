// UI Manual §6 — the ONLY motion curves allowed.
export const springs = {
  pop: { type: "spring", stiffness: 500, damping: 26 }, // buttons, taps
  bounce: { type: "spring", stiffness: 260, damping: 12 }, // celebrations, bubble
  drift: { duration: 2.4, ease: "easeInOut", repeat: Infinity, repeatType: "mirror" }, // idle float
} as const;
