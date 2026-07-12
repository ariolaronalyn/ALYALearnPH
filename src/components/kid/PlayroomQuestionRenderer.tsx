"use client";

import { AlyaStage } from "./AlyaStage";
import { PromptBar } from "./PromptBar";
import { AnswerGrid } from "./AnswerGrid";
import { OneTapNextBubble } from "./OneTapNextBubble";
import { useQuestionFlow } from "./useQuestionFlow";
import type { RendererQuestion, SubmittedAnswer } from "./rendererTypes";

// UI Manual §2.1/§8.2 — Playroom lesson screen: ALYA ~28% left, content right, 2 giant answers
// stacked, no progress UI. Navigation is the One-Tap-Next bubble — no silent auto-advance.
export function PlayroomQuestionRenderer({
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
  const { question, selected, wrongTileId, showCorrectGlow, isResolved, handleTap, goNext, trigger, lineText } = useQuestionFlow({
    questions,
    noFail,
    childName,
    languagePref,
    repeatNudge,
    onComplete,
  });

  return (
    <div className="flex min-h-screen items-center p-6" style={{ gap: "var(--gap)" }}>
      <div style={{ width: "var(--alya-stage)" }} className="flex flex-shrink-0 justify-center">
        <AlyaStage trigger={trigger} lineText={lineText} />
      </div>

      <div className="flex flex-1 flex-col items-center gap-8">
        <PromptBar promptEn={question.promptEn} />

        {question.groups && (
          <div className="flex justify-center gap-6" style={{ fontSize: "var(--prompt-size)" }}>
            {question.groups.map((g) => (
              <div key={g.label}>{"⭐".repeat(g.count)}</div>
            ))}
          </div>
        )}

        <AnswerGrid
          tiles={question.tiles}
          correctTileIds={question.correctTileIds}
          selected={selected}
          wrongTileId={wrongTileId}
          showCorrectGlow={showCorrectGlow}
          onTap={handleTap}
        />

        {isResolved && <OneTapNextBubble onPress={goNext} />}
      </div>
    </div>
  );
}
