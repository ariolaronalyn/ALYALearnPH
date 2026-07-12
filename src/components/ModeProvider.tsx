"use client";

import { createContext, useContext, useEffect } from "react";
import type { UiMode } from "@/lib/uiMode";

const ModeContext = createContext<UiMode>("quest");

// UI Manual §2 — sets data-mode on <html> so the CSS token cascade (globals.css §3) applies,
// and exposes the mode to client components via context.
export function ModeProvider({ mode, children }: { mode: UiMode; children: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.dataset.mode = mode;
  }, [mode]);

  return <ModeContext.Provider value={mode}>{children}</ModeContext.Provider>;
}

export function useUiMode(): UiMode {
  return useContext(ModeContext);
}
