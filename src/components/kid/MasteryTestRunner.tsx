"use client";

import { useEffect, useRef, useState } from "react";
import { speak } from "@/lib/speech";
import { useAlya } from "@/lib/alya";
import { AlyaStage } from "./AlyaStage";
import type { RendererQuestion, SubmittedAnswer } from "./rendererTypes";

// manual Screen 14 — mastery test. Single-attempt (no retry-until-correct forgiveness like
// regular worksheets — a test isn't practice) and simpler tap-based interactions throughout,
// including tap-source-then-tap-target for drag-pairs questions (rather than continuous
// pointer-drag) since this mixes tap and drag_drop mechanics in one sequence — a self-contained
// component rather than a risky extraction-refactor of QuestionRenderer/DragDropRenderer.
export function MasteryTestRunner({
  questions,
  languagePref,
  onComplete,
}: {
  questions: RendererQuestion[];
  languagePref: "en" | "fil";
  onComplete: (answers: SubmittedAnswer[]) => void;
}) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [selectedDraggable, setSelectedDraggable] = useState<string | null>(null);
  const [placements, setPlacements] = useState<Record<string, string>>({});
  const answersRef = useRef<SubmittedAnswer[]>([]);
  const { trigger, lineText, fire } = useAlya(languagePref);

  const question = questions[index];
  const isDragPairs = question.mode === "drag-pairs";

  useEffect(() => {
    fire(index === 0 ? "mastery_start" : "question_shown");
    speak(question.promptEn, "en");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  function resetForNext() {
    setSelected([]);
    setSelectedDraggable(null);
    setPlacements({});
  }

  function advance(answer: SubmittedAnswer) {
    answersRef.current.push(answer);
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      resetForNext();
    } else {
      onComplete(answersRef.current);
    }
  }

  function targetSelectCount(): number {
    if (question.mode === "select-one") return 1;
    return question.correctTileIds.length || question.targetCount || 1;
  }

  function handleTileTap(tileId: string) {
    if (question.mode === "drag-pairs") {
      if (!selectedDraggable) setSelectedDraggable(tileId);
      return;
    }
    setSelected((prev) => {
      if (prev.includes(tileId)) return prev;
      const next = [...prev, tileId];
      if (next.length >= targetSelectCount()) {
        setTimeout(() => advance({ instanceId: question.instanceId, selectedTileIds: next }), 300);
      }
      return next;
    });
  }

  function handleZoneTap(zoneId: string) {
    if (question.mode !== "drag-pairs" || !selectedDraggable) return;
    const nextPlacements = { ...placements, [selectedDraggable]: zoneId };
    setPlacements(nextPlacements);
    setSelectedDraggable(null);
    if (Object.keys(nextPlacements).length >= question.tiles.length) {
      setTimeout(() => advance({ instanceId: question.instanceId, placements: nextPlacements }), 300);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col gap-6 p-6">
      <p className="text-center text-sm text-gray-500">
        Level Test — Question {index + 1} of {questions.length}
      </p>

      <div className="flex flex-col items-center gap-2 text-center">
        <p className="text-xl font-semibold">{question.promptEn}</p>
        <p className="text-sm text-gray-500">{question.promptFil}</p>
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

      {isDragPairs && question.zones && (
        <div className="flex justify-center gap-4">
          {question.zones.map((zone) => {
            const placedTileId = Object.entries(placements).find(([, z]) => z === zone.id)?.[0];
            const placedTile = question.tiles.find((t) => t.id === placedTileId);
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => handleZoneTap(zone.id)}
                className="flex min-h-[64px] min-w-[64px] items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 p-2 text-2xl"
              >
                {placedTile ? placedTile.emoji ?? placedTile.label : zone.emoji ?? zone.label}
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        {question.tiles
          .filter((t) => !isDragPairs || !(t.id in placements))
          .map((tile) => (
            <button
              key={tile.id}
              type="button"
              onClick={() => handleTileTap(tile.id)}
              className={[
                "flex min-h-[48px] items-center justify-center rounded-lg border-2 p-4 text-2xl font-medium",
                selected.includes(tile.id) || selectedDraggable === tile.id ? "border-green-500 bg-green-50" : "border-gray-300",
              ].join(" ")}
            >
              {tile.emoji ?? tile.label}
            </button>
          ))}
      </div>

      <AlyaStage trigger={trigger} lineText={lineText} compact />
    </div>
  );
}
