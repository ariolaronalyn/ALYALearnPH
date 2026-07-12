import { useEffect, useRef, useState } from "react";
import { useAlya } from "@/lib/alya";
import type { RendererQuestion, SubmittedAnswer } from "./rendererTypes";

const PAUSE_TIMEOUT_MS = 4000;

// Scoring/state machine + ALYA choreography extracted out of QuestionRenderer so Playroom and
// the default (Adventure/Quest, for now) presentations can share identical logic. Unlike the
// original inline version, this hook does NOT own the post-answer advance delay — it exposes
// `isResolved` and a plain `goNext()`, and the caller decides when to invoke it (a setTimeout
// for the default renderer, matching its current behavior exactly; a tap on <OneTapNextBubble>
// for Playroom, per manual §2.1's "One-Tap Next bubble only" navigation model).
export function useQuestionFlow({
  questions,
  noFail,
  childName,
  languagePref = "en",
  repeatNudge = false,
  onComplete,
}: {
  questions: RendererQuestion[];
  noFail: boolean;
  childName?: string;
  languagePref?: "en" | "fil";
  repeatNudge?: boolean;
  onComplete: (answers: SubmittedAnswer[]) => void;
}) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [wrongTileId, setWrongTileId] = useState<string | null>(null);
  const [firstAttemptLocked, setFirstAttemptLocked] = useState(false);
  const [firstAttemptTileId, setFirstAttemptTileId] = useState<string | null>(null);
  const [hadWrongTap, setHadWrongTap] = useState(false);
  const [showCorrectGlow, setShowCorrectGlow] = useState(false);
  const [wrongCount, setWrongCount] = useState(0);
  const [isResolved, setIsResolved] = useState(false);

  const answersRef = useRef<SubmittedAnswer[]>([]);
  const pendingFinalIdsRef = useRef<string[]>([]);
  const pauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { trigger, lineText, fire } = useAlya(languagePref);

  const question = questions[index];
  const isDone = selected.size === question.correctTileIds.length;

  // manual §11.2 ALYA loop: session_start once, question_shown per question, with a 4s pause
  // timer that fires pause_timeout if the child hasn't answered.
  useEffect(() => {
    if (index === 0) fire(repeatNudge ? "repeat_nudge" : "session_start", { childName });
    else fire("question_shown", { childName });

    if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
    pauseTimerRef.current = setTimeout(() => fire("pause_timeout", { childName }), PAUSE_TIMEOUT_MS);
    return () => {
      if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.instanceId]);

  function clearPauseTimer() {
    if (pauseTimerRef.current) {
      clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
  }

  function resetForNext() {
    setSelected(new Set());
    setWrongTileId(null);
    setFirstAttemptLocked(false);
    setFirstAttemptTileId(null);
    setHadWrongTap(false);
    setShowCorrectGlow(false);
    setWrongCount(0);
    setIsResolved(false);
  }

  function goNext() {
    answersRef.current.push({ instanceId: question.instanceId, selectedTileIds: pendingFinalIdsRef.current });
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      resetForNext();
    } else {
      fire("session_end", { childName });
      onComplete(answersRef.current);
    }
  }

  function handleSelectOneTap(tileId: string) {
    if (firstAttemptLocked && !showCorrectGlow) return; // already resolved, awaiting goNext
    clearPauseTimer();
    const correct = question.correctTileIds.includes(tileId);

    if (!firstAttemptLocked) {
      setFirstAttemptLocked(true);
      setFirstAttemptTileId(tileId);
    }

    if (correct) {
      fire("correct", { childName });
      setSelected(new Set([tileId]));
      pendingFinalIdsRef.current = [firstAttemptTileId ?? tileId];
      setIsResolved(true);
      return;
    }

    setWrongTileId(tileId);
    setTimeout(() => setWrongTileId(null), 350);
    const nextWrongCount = wrongCount + 1;
    setWrongCount(nextWrongCount);
    if (noFail || nextWrongCount >= 3) {
      fire("wrong_3", { childName });
      setShowCorrectGlow(true); // glow the correct tile + prompt replay (manual §5.4.1 / Screen 12)
    } else {
      fire("wrong_1", { childName });
    }
  }

  function handleSelectAllTap(tileId: string) {
    if (isDone) return;
    clearPauseTimer();
    if (question.correctTileIds.includes(tileId)) {
      setSelected((prev) => {
        const next = new Set(prev).add(tileId);
        if (next.size === question.correctTileIds.length) {
          fire("correct", { childName });
          pendingFinalIdsRef.current = hadWrongTap ? [] : Array.from(next);
          setIsResolved(true);
        }
        return next;
      });
    } else {
      setHadWrongTap(true);
      setWrongTileId(tileId);
      setTimeout(() => setWrongTileId(null), 350);
      fire("wrong_1", { childName });
    }
  }

  function handleTap(tileId: string) {
    if (question.mode === "select-one") handleSelectOneTap(tileId);
    else handleSelectAllTap(tileId);
  }

  return {
    question,
    index,
    total: questions.length,
    selected,
    wrongTileId,
    showCorrectGlow,
    wrongCount,
    isResolved,
    handleTap,
    goNext,
    trigger,
    lineText,
  };
}
