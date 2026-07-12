"use client";

import { KidButton, type KidButtonColor } from "./KidButton";
import type { RendererTile } from "./rendererTypes";

const PALETTE: KidButtonColor[] = ["teal", "coral", "violet", "sky"];

// UI Manual §4 <AnswerGrid> — lays out KidButton answers. Playroom stacks 2 giant answers
// (§8.2); it renders whatever tiles the lesson sends rather than truncating to enforce the
// "max 2 options" rule, since that's a content-authoring concern for Playroom-level worksheets.
export function AnswerGrid({
  tiles,
  correctTileIds,
  selected,
  wrongTileId,
  showCorrectGlow,
  onTap,
}: {
  tiles: RendererTile[];
  correctTileIds: string[];
  selected: Set<string>;
  wrongTileId: string | null;
  showCorrectGlow: boolean;
  onTap: (tileId: string) => void;
}) {
  return (
    <div className="flex flex-col items-center" style={{ gap: "var(--gap)" }}>
      {tiles.map((tile, i) => {
        const isCorrectTile = correctTileIds.includes(tile.id);
        const isSelected = selected.has(tile.id);
        const state = wrongTileId === tile.id ? "wrong" : isSelected || (showCorrectGlow && isCorrectTile) ? "correct" : "idle";

        return (
          <KidButton
            key={tile.id}
            color={PALETTE[i % PALETTE.length]}
            icon={<span className="text-4xl">{tile.emoji ?? tile.label}</span>}
            size="hero"
            state={state}
            onPress={() => onTap(tile.id)}
          />
        );
      })}
    </div>
  );
}
