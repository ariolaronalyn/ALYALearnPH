export type RendererTile = {
  id: string;
  label: string;
  render: "letter" | "lowercase" | "picture" | "text" | "icon";
  emoji?: string;
};

export type RendererZone = { id: string; label: string; emoji?: string };

export type RendererQuestion = {
  instanceId: string;
  mode: "select-one" | "select-all" | "drag-pairs" | "drag-collect";
  promptEn: string;
  promptFil: string;
  tiles: RendererTile[];
  correctTileIds: string[];
  groups?: { label: string; count: number }[];
  zones?: RendererZone[];
  pairs?: Record<string, string>;
  targetCount?: number;
};

export type SubmittedAnswer = {
  instanceId: string;
  selectedTileIds?: string[];
  placements?: Record<string, string>;
};
