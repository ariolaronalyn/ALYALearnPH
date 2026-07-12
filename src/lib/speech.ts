import { useCallback, useEffect, useRef, useState } from "react";

// manual §13 — TTS: window.speechSynthesis for dynamic text; pick a fil-PH/en-PH voice when
// available, else en-US.
let cachedVoices: SpeechSynthesisVoice[] = [];

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return Promise.resolve([]);
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) {
    cachedVoices = existing;
    return Promise.resolve(existing);
  }
  return new Promise((resolve) => {
    window.speechSynthesis.onvoiceschanged = () => {
      cachedVoices = window.speechSynthesis.getVoices();
      resolve(cachedVoices);
    };
  });
}

function pickVoice(voices: SpeechSynthesisVoice[], lang: "en" | "fil"): SpeechSynthesisVoice | undefined {
  const preferred = lang === "fil" ? ["fil-PH", "fil", "en-PH"] : ["en-PH", "en-US"];
  for (const code of preferred) {
    const match = voices.find((v) => v.lang.toLowerCase() === code.toLowerCase());
    if (match) return match;
  }
  return voices.find((v) => v.lang.toLowerCase().startsWith("en"));
}

export async function speak(text: string, lang: "en" | "fil" = "en") {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) return;
  const voices = cachedVoices.length > 0 ? cachedVoices : await loadVoices();
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickVoice(voices, lang);
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang ?? (lang === "fil" ? "fil-PH" : "en-US");
  window.speechSynthesis.cancel(); // never talk over a previous line
  window.speechSynthesis.speak(utterance);
}

// manual §13 — STT: webkitSpeechRecognition where available; match = case-insensitive
// levenshtein <= 1. No speech API? Fall back to tap options (caller's responsibility via
// `supported`). Never block progress on STT confidence.
export function levenshteinDistance(a: string, b: string): number {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  const dp: number[][] = Array.from({ length: s.length + 1 }, (_, i) => [i, ...Array(t.length).fill(0)]);
  for (let j = 0; j <= t.length; j++) dp[0][j] = j;
  for (let i = 1; i <= s.length; i++) {
    for (let j = 1; j <= t.length; j++) {
      dp[i][j] =
        s[i - 1] === t[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[s.length][t.length];
}

export function matchesExpected(transcript: string, expected: string): boolean {
  return levenshteinDistance(transcript.trim(), expected.trim()) <= 1;
}

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike; SpeechRecognition?: new () => SpeechRecognitionLike })
    .webkitSpeechRecognition ??
    (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition;
}

export function useSpeechRecognition(lang: "en" | "fil" = "en") {
  const [supported] = useState(() => getSpeechRecognitionCtor() !== undefined);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const start = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return; // graceful fallback — caller checks `supported` and falls back to tap options
    const recognition = new Ctor();
    recognition.lang = lang === "fil" ? "fil-PH" : "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript ?? "";
      setTranscript(text);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setTranscript("");
    setListening(true);
    recognition.start();
  }, [lang]);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
    setListening(false);
  }, []);

  return { supported, listening, transcript, start, stop };
}
