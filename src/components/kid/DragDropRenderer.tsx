"use client";

import { useEffect, useRef, useState } from "react";
import { speak } from "@/lib/speech";
import { useAlya } from "@/lib/alya";
import { AlyaStage } from "./AlyaStage";
import type { RendererQuestion, SubmittedAnswer } from "./rendererTypes";

// manual Screen 12 "drag-and-drop" — pointer events (not the HTML5 native drag API, which has
// unreliable mobile/touch support). A dragged tile follows the pointer; on release it's
// hit-tested against drop-zone bounding boxes. Once a tile is accepted, it moves from the
// draggable tray into its zone via a state re-render rather than manual DOM position math.
// ALYA integration here is session_start/session_end only (finer pause/correct/wrong
// choreography stays scoped to QuestionRenderer — see plan).
export function DragDropRenderer({
  questions,
  childName,
  languagePref = "en",
  repeatNudge = false,
  onComplete,
}: {
  questions: RendererQuestion[];
  childName?: string;
  languagePref?: "en" | "fil";
  repeatNudge?: boolean;
  onComplete: (answers: SubmittedAnswer[]) => void;
}) {
  const [index, setIndex] = useState(0);
  const [placedZoneByTile, setPlacedZoneByTile] = useState<Record<string, string>>({}); // drag-pairs
  const [collected, setCollected] = useState<Set<string>>(new Set()); // drag-collect
  const [rejectedTileId, setRejectedTileId] = useState<string | null>(null);
  const [hadWrongTap, setHadWrongTap] = useState(false);

  const firstAttemptPlacementsRef = useRef<Record<string, string>>({});
  const answersRef = useRef<SubmittedAnswer[]>([]);
  const draggingRef = useRef<{ id: string; originX: number; originY: number } | null>(null);
  const tileRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const zoneRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const question = questions[index];
  const { trigger, lineText, fire } = useAlya(languagePref);

  useEffect(() => {
    if (index === 0) fire(repeatNudge ? "repeat_nudge" : "session_start", { childName });
    speak(question.promptEn, "en");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.instanceId]);

  function resetForNext() {
    setPlacedZoneByTile({});
    setCollected(new Set());
    setRejectedTileId(null);
    setHadWrongTap(false);
    firstAttemptPlacementsRef.current = {};
  }

  function advance(answer: SubmittedAnswer) {
    answersRef.current.push(answer);
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      resetForNext();
    } else {
      fire("session_end", { childName });
      onComplete(answersRef.current);
    }
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>, tileId: string) {
    const el = tileRefs.current[tileId];
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    draggingRef.current = { id: tileId, originX: e.clientX, originY: e.clientY };
    el.style.transition = "none";
    el.style.zIndex = "10";
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>, tileId: string) {
    const drag = draggingRef.current;
    if (!drag || drag.id !== tileId) return;
    const el = tileRefs.current[tileId];
    if (!el) return;
    el.style.transform = `translate(${e.clientX - drag.originX}px, ${e.clientY - drag.originY}px)`;
  }

  function handlePointerUp(_e: React.PointerEvent<HTMLDivElement>, tileId: string) {
    const drag = draggingRef.current;
    if (!drag || drag.id !== tileId) return;
    draggingRef.current = null;
    const el = tileRefs.current[tileId];
    if (!el) return;
    el.style.transition = "transform 0.2s";
    el.style.zIndex = "1";

    const tileRect = el.getBoundingClientRect();
    const center = { x: tileRect.left + tileRect.width / 2, y: tileRect.top + tileRect.height / 2 };
    let droppedZoneId: string | null = null;
    for (const zone of question.zones ?? []) {
      const zoneEl = zoneRefs.current[zone.id];
      if (!zoneEl) continue;
      const r = zoneEl.getBoundingClientRect();
      if (center.x >= r.left && center.x <= r.right && center.y >= r.top && center.y <= r.bottom) {
        droppedZoneId = zone.id;
        break;
      }
    }

    if (!droppedZoneId) {
      el.style.transform = "translate(0px, 0px)";
      return;
    }

    if (question.mode === "drag-pairs") {
      if (!(tileId in firstAttemptPlacementsRef.current)) {
        firstAttemptPlacementsRef.current[tileId] = droppedZoneId;
      }
      const isCorrect = question.pairs?.[tileId] === droppedZoneId;
      if (isCorrect) {
        setPlacedZoneByTile((prev) => {
          const next = { ...prev, [tileId]: droppedZoneId as string };
          if (Object.keys(next).length === question.tiles.length) {
            setTimeout(
              () => advance({ instanceId: question.instanceId, placements: { ...firstAttemptPlacementsRef.current } }),
              500
            );
          }
          return next;
        });
      } else {
        setRejectedTileId(tileId);
        setTimeout(() => setRejectedTileId(null), 350);
        el.style.transform = "translate(0px, 0px)";
      }
      return;
    }

    // drag-collect
    const targetCount = question.targetCount;
    const identityFiltered = targetCount === undefined;
    const belongsHere = identityFiltered ? question.correctTileIds.includes(tileId) : true;
    const wouldExceedCount = targetCount !== undefined && collected.size >= targetCount;

    if (belongsHere && !wouldExceedCount) {
      setCollected((prev) => {
        const next = new Set(prev).add(tileId);
        const doneCount = targetCount ?? question.correctTileIds.length;
        if (next.size === doneCount) {
          const finalIds = hadWrongTap ? [] : Array.from(next);
          setTimeout(() => advance({ instanceId: question.instanceId, selectedTileIds: finalIds }), 500);
        }
        return next;
      });
    } else {
      setHadWrongTap(true);
      setRejectedTileId(tileId);
      setTimeout(() => setRejectedTileId(null), 350);
      el.style.transform = "translate(0px, 0px)";
    }
  }

  const isPlaced = (tileId: string) => tileId in placedZoneByTile || collected.has(tileId);
  const draggableTiles = question.tiles.filter((t) => !isPlaced(t.id));

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col gap-6 p-6">
      <p className="text-center text-sm text-gray-500">
        Question {index + 1} of {questions.length}
      </p>

      <div className="flex flex-col items-center gap-2 text-center">
        <p className="text-xl font-semibold">{question.promptEn}</p>
        <p className="text-sm text-gray-500">{question.promptFil}</p>
        <button
          type="button"
          aria-label="Replay audio"
          onClick={() => speak(question.promptEn, "en")}
          className="mt-1 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-2xl"
        >
          🔊
        </button>
      </div>

      <div className="flex justify-center gap-4">
        {question.zones?.map((zone) => {
          const placedTileId = Object.entries(placedZoneByTile).find(([, z]) => z === zone.id)?.[0];
          const placedTile = question.tiles.find((t) => t.id === placedTileId);
          const collectedHere = question.mode === "drag-collect" ? question.tiles.filter((t) => collected.has(t.id)) : [];

          return (
            <div
              key={zone.id}
              ref={(el) => {
                zoneRefs.current[zone.id] = el;
              }}
              className="flex min-h-[64px] min-w-[64px] flex-wrap items-center justify-center gap-1 rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 p-2 text-2xl"
            >
              {placedTile ? (
                <span>{placedTile.emoji ?? placedTile.label}</span>
              ) : question.mode === "drag-collect" ? (
                collectedHere.length > 0 ? (
                  collectedHere.map((t) => <span key={t.id}>{t.emoji ?? t.label}</span>)
                ) : (
                  <span className="text-sm text-gray-400">{zone.emoji ?? zone.label}</span>
                )
              ) : (
                <span className="text-sm text-gray-400">{zone.emoji ?? zone.label}</span>
              )}
            </div>
          );
        })}
      </div>

      {question.targetCount !== undefined && (
        <p className="text-center text-sm text-gray-500">
          {collected.size} / {question.targetCount}
        </p>
      )}

      <div className="flex flex-wrap justify-center gap-4">
        {draggableTiles.map((tile) => (
          <div
            key={tile.id}
            ref={(el) => {
              tileRefs.current[tile.id] = el;
            }}
            onPointerDown={(e) => handlePointerDown(e, tile.id)}
            onPointerMove={(e) => handlePointerMove(e, tile.id)}
            onPointerUp={(e) => handlePointerUp(e, tile.id)}
            className={[
              "flex min-h-[48px] min-w-[48px] touch-none items-center justify-center rounded-lg border-2 p-3 text-2xl font-medium",
              rejectedTileId === tile.id ? "animate-pulse border-red-400 bg-red-50" : "border-gray-300 bg-white",
            ].join(" ")}
            style={{ cursor: "grab" }}
          >
            {tile.emoji ?? tile.label}
          </div>
        ))}
      </div>

      <AlyaStage trigger={trigger} lineText={lineText} compact />
    </div>
  );
}
