import storyCatalogJson from "./storyCatalog.json";

// Phase 8 — Story catalog. No story content exists in seed_content.json (only badges/decks/
// missions/voice-lines were provided) — placeholder content I authored to match the manual's
// spec (BP §5.3 Story Level Worlds character names reused for continuity — Bibo/Luna already
// exist in the seeded alya_voice_lines lore). Each story is a narrated illustrated slideshow
// (no video production pipeline exists), not literal produced video. JSON-backed (like
// badgeCatalog.ts/dailyMissionPool.ts) so scripts/generate_story_audio.py can read/rewrite it.
export type StoryPage = {
  textEn: string;
  textFil: string;
  emoji: string;
  audioUrlEn?: string;
  audioUrlFil?: string;
};

export type StoryCategory = "learning" | "bedtime" | "alamat" | "values" | "bayani" | "singalong" | "animals" | "reward_clip";

export type StoryCatalogEntry = {
  story_code: string;
  title: string;
  title_fil: string;
  category: StoryCategory;
  age_min: number;
  age_max: number;
  duration_mins: number;
  language: "en" | "fil" | "bilingual";
  price: number;
  is_free_tier: boolean;
  pages: StoryPage[];
};

export const storyCatalog = storyCatalogJson as StoryCatalogEntry[];
