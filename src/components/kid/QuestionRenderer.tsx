"use client";

import { useEffect } from "react";
import { speak } from "@/lib/speech";
import { AlyaStage } from "./AlyaStage";
export type { RendererTile, RendererQuestion, SubmittedAnswer } from "./rendererTypes";
import type { RendererQuestion, SubmittedAnswer } from "./rendererTypes";
import { useQuestionFlow } from "./useQuestionFlow";

// manual Screen 12 + §9.1/§5.4.1 — one question at a time, tap targets >=48px, all feedback is
// local state (no network call per tap, so the <200ms criterion holds structurally). The
// scoring state machine + ALYA choreography live in useQuestionFlow (shared with
// PlayroomQuestionRenderer); this component is just the Adventure/Quest presentation, which
// auto-advances 500ms after a question resolves (unchanged from before the hook extraction).
export function QuestionRenderer({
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
  const { question, index, total, selected, wrongTileId, showCorrectGlow, wrongCount, isResolved, handleTap, goNext, trigger, lineText } =
    useQuestionFlow({ questions, noFail, childName, languagePref, repeatNudge, onComplete });

  // manual §9.1 "Audio-first" — every prompt has audio, played automatically as it appears.
  useEffect(() => {
    speak(question.promptEn, "en");
  }, [question.instanceId, question.promptEn]);

  useEffect(() => {
    if (!isResolved) return;
    const timer = setTimeout(goNext, 500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isResolved]);

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col gap-6 p-6">
      <p className="text-center text-sm text-gray-500">
        Question {index + 1} of {total}
      </p>

      <div className="flex flex-col items-center gap-2 text-center">
        <p className="text-xl font-semibold">{question.promptEn}</p>
        <p className="text-sm text-gray-500">{question.promptFil}</p>
        <button
          type="button"
          aria-label="Replay audio"
          onClick={() => speak(lineText ?? question.promptEn, "en")}
          className="mt-1 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-2xl"
        >
          🔊
        </button>
      </div>

      {question.groups && (
        <div className="flex justify-center gap-6 text-lg">
          {question.groups.map((g) => (
            <div key={g.label}>
              {"⭐".repeat(g.count)} <span className="text-sm text-gray-500">({g.count})</span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        {question.tiles.map((tile) => {
          const isCorrectTile = question.correctTileIds.includes(tile.id);
          const isSelected = selected.has(tile.id);
          const isShaking = wrongTileId === tile.id;
          const isGlowing = showCorrectGlow && isCorrectTile && !isSelected;

          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => handleTap(tile.id)}
              className={[
                "flex min-h-[48px] items-center justify-center rounded-lg border-2 p-4 text-2xl font-medium transition",
                isSelected ? "border-green-500 bg-green-50" : "border-gray-300",
                isShaking ? "animate-pulse border-red-400 bg-red-50" : "",
                isGlowing ? "border-yellow-400 bg-yellow-50 ring-4 ring-yellow-200" : "",
              ].join(" ")}
            >
              {tile.emoji ?? tile.label}
            </button>
          );
        })}
      </div>

      {wrongCount > 0 && !showCorrectGlow && <p className="text-center text-sm text-gray-400">Try again! 💪</p>}

      <AlyaStage trigger={trigger} lineText={lineText} compact />
    </div>
  );
}
