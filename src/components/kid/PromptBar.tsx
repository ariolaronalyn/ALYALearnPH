"use client";

import { useEffect } from "react";
import { speak } from "@/lib/speech";
import { useUiMode } from "@/components/ModeProvider";

// UI Manual §4 <PromptBar> — the spoken question line. Text is hidden in Playroom (§2.1:
// "Text: None functional" — a sentence is spoken, not written). Always shows the >=48px replay
// button and auto-plays once on mount.
export function PromptBar({ promptEn }: { promptEn: string }) {
  const mode = useUiMode();

  useEffect(() => {
    speak(promptEn, "en");
  }, [promptEn]);

  return (
    <div className="flex flex-col items-center gap-2 text-center">
      {mode !== "playroom" && <p style={{ fontSize: "var(--prompt-size)" }}>{promptEn}</p>}
      <button
        type="button"
        aria-label="Replay audio"
        onClick={() => speak(promptEn, "en")}
        className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-2xl shadow"
      >
        🔊
      </button>
    </div>
  );
}
