import { useCallback, useEffect, useRef, useState } from "react";
import { speak } from "./speech";

// manual §11.1 — the trigger set a real .riv state machine would expose. Kept identical even
// though a 2D stand-in renders them for now (see AlyaStage.tsx), so swapping in a real .riv
// later only touches the renderer, not this event API.
export type AlyaTrigger =
  | "idle"
  | "wave"
  | "point_left"
  | "point_right"
  | "clap"
  | "jump_cheer"
  | "think"
  | "silly_oops"
  | "model_trace"
  | "dance"
  | "sleep";

export type AlyaEvent =
  | "question_shown"
  | "pause_timeout"
  | "correct"
  | "wrong_1"
  | "wrong_3"
  | "teach_luna"
  | "session_start"
  | "session_end"
  | "mastery_start"
  | "mastery_pass"
  | "mastery_fail"
  | "repeat_nudge";

// manual §11.2's event map, adjusted to the real seeded line_code prefixes: no "ask_*" prefix
// exists in the actual 150 rows, so question_shown uses "transition" (the closest real fit);
// everything else matches the manual's illustrative names exactly. "mastery" is a real category
// the manual didn't anticipate but fits this flow perfectly.
const EVENT_MAP: Record<AlyaEvent, { anim: AlyaTrigger; linePrefix: string }> = {
  question_shown: { anim: "point_right", linePrefix: "transition" },
  pause_timeout: { anim: "think", linePrefix: "encourage" },
  correct: { anim: "jump_cheer", linePrefix: "praise" },
  wrong_1: { anim: "silly_oops", linePrefix: "try_again" },
  wrong_3: { anim: "point_left", linePrefix: "hint" },
  teach_luna: { anim: "think", linePrefix: "luna_wrong" },
  session_start: { anim: "wave", linePrefix: "greeting" },
  session_end: { anim: "sleep", linePrefix: "goodbye" },
  mastery_start: { anim: "think", linePrefix: "mastery" },
  mastery_pass: { anim: "jump_cheer", linePrefix: "mastery" },
  mastery_fail: { anim: "silly_oops", linePrefix: "mastery" },
  // PM §9.4 — "repeat request honored up to 3x, then a nudge line plays": fires when the same
  // worksheet has been served 3+ times in a row (lesson/page.tsx tracks this client-side).
  repeat_nudge: { anim: "think", linePrefix: "nudge" },
};

type VoiceLine = {
  lineCode: string;
  category: string;
  textEn: string;
  textFil: string;
  animationState: string | null;
  audioUrlEn: string | null;
  audioUrlFil: string | null;
};

// Real pre-generated neural audio (scripts/generate_voice_pack.py) for the ~126 lines with no
// {name} placeholder — natural voice instead of the robotic browser TTS fallback. Lines with
// {name} (personalized at runtime) have no pre-baked audio and always use speak() below.
function playAudioFile(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const audio = new Audio(url);
    audio.onended = () => resolve();
    audio.onerror = () => reject(new Error(`playAudioFile: failed to play ${url}`));
    audio.play().catch(reject);
  });
}

let cachedLines: VoiceLine[] | null = null;
let cachedLinesPromise: Promise<VoiceLine[]> | null = null;

async function loadLines(): Promise<VoiceLine[]> {
  if (cachedLines) return cachedLines;
  if (!cachedLinesPromise) {
    cachedLinesPromise = fetch("/api/alya/lines")
      .then((res) => res.json())
      .then((data) => {
        cachedLines = data.lines ?? [];
        return cachedLines as VoiceLine[];
      });
  }
  return cachedLinesPromise;
}

function pickLine(lines: VoiceLine[], prefix: string): VoiceLine | undefined {
  const matches = lines.filter((l) => l.lineCode.startsWith(`${prefix}_`));
  if (matches.length === 0) return undefined;
  return matches[Math.floor(Math.random() * matches.length)];
}

// manual §11.3 — playLine() is a queue of max length 1: a new event always replaces a pending
// one (ALYA never talks over the child's action, but also never queues up a backlog of lines).
export function useAlya(languagePref: "en" | "fil" = "en") {
  const [trigger, setTrigger] = useState<AlyaTrigger>("idle");
  const [lineText, setLineText] = useState<string | null>(null);
  const latestEventRef = useRef<AlyaEvent | null>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    loadLines();
  }, []);

  const fire = useCallback(
    async (event: AlyaEvent, ctx?: { childName?: string }) => {
      latestEventRef.current = event;
      const map = EVENT_MAP[event];
      const lines = await loadLines();
      if (latestEventRef.current !== event) return; // superseded while lines were loading

      setTrigger(map.anim);
      const line = pickLine(lines, map.linePrefix);
      const text = line ? (languagePref === "fil" ? line.textFil || line.textEn : line.textEn) : null;
      const substituted = text && ctx?.childName ? text.replace(/\{name\}/g, ctx.childName) : text;
      setLineText(substituted ?? null);

      const audioUrl = languagePref === "fil" ? line?.audioUrlFil : line?.audioUrlEn;
      if (audioUrl) {
        playAudioFile(audioUrl).catch(() => {
          if (substituted) speak(substituted, languagePref);
        });
      } else if (substituted) {
        speak(substituted, languagePref);
      }

      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      idleTimerRef.current = setTimeout(() => {
        setTrigger("idle");
        setLineText(null);
      }, 2500);
    },
    [languagePref]
  );

  useEffect(() => {
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, []);

  return { trigger, lineText, fire };
}
