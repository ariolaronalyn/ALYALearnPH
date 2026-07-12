// Phase 9 — Can-Do checklist (PM §14 / BP Screen 6 "Subject breakdown"). No outcomes table
// exists in seed_content.json — authored content mapping each outcome to a contiguous slice of
// that subject/level's real worksheet_code sequence (confirmed against the seeded
// question_templates), not a literal manual-specified 1:1 skill mapping (none exists in the
// provided content). Levels 1-2 only, matching the only levels with real seeded worksheets.
export type CanDoOutcome = {
  outcome_code: string;
  desc_en: string;
  desc_fil: string;
  level: number;
  worksheet_codes: string[];
};

export const canDoChecklist: Record<"reading" | "math" | "writing", CanDoOutcome[]> = {
  reading: [
    { outcome_code: "r1_sounds", desc_en: "Knows letter sounds", desc_fil: "Alam ang tunog ng mga titik", level: 1, worksheet_codes: ["1A", "1B", "1C", "1D"] },
    { outcome_code: "r1_match", desc_en: "Matches sounds to letters and spots patterns", desc_fil: "Nagtutugma ng tunog sa titik", level: 1, worksheet_codes: ["1E", "1F", "1G"] },
    { outcome_code: "r1_blend", desc_en: "Blends sounds into simple words", desc_fil: "Pinagsasama ang tunog upang bumuo ng salita", level: 1, worksheet_codes: ["1H", "1I", "1J"] },
    { outcome_code: "r2_words", desc_en: "Reads simple 3-letter words", desc_fil: "Bumabasa ng payak na 3-titik na salita", level: 2, worksheet_codes: ["2A", "2B", "2C", "2D"] },
    { outcome_code: "r2_trace", desc_en: "Traces and recognizes new words", desc_fil: "Sinusundan at nakikilala ang bagong salita", level: 2, worksheet_codes: ["2E", "2F", "2G"] },
    { outcome_code: "r2_review", desc_en: "Reads and reviews a mix of words", desc_fil: "Bumabasa at sinusuri ang halu-halong salita", level: 2, worksheet_codes: ["2H", "2I", "2J"] },
  ],
  math: [
    { outcome_code: "m1_count", desc_en: "Counts and recognizes numbers", desc_fil: "Bumibilang at nakikilala ang mga numero", level: 1, worksheet_codes: ["1A", "1B", "1C", "1D"] },
    { outcome_code: "m1_compare", desc_en: "Compares more/less and sorts by color", desc_fil: "Naghahambing ng higit/kulang at nag-uuri ayon sa kulay", level: 1, worksheet_codes: ["1E", "1F", "1G"] },
    { outcome_code: "m1_pattern", desc_en: "Sees patterns and what comes next", desc_fil: "Nakikita ang padron at ang susunod na hakbang", level: 1, worksheet_codes: ["1H", "1I", "1J"] },
    { outcome_code: "m2_count", desc_en: "Counts and compares larger groups", desc_fil: "Bumibilang at naghahambing ng mas malaking grupo", level: 2, worksheet_codes: ["2A", "2B", "2C", "2D"] },
    { outcome_code: "m2_trace", desc_en: "Traces numbers confidently", desc_fil: "Buong tiwalang sinusundan ang mga numero", level: 2, worksheet_codes: ["2E", "2F", "2G"] },
    { outcome_code: "m2_review", desc_en: "Sorts, compares, and reviews a mix", desc_fil: "Nag-uuri, naghahambing, at sinusuri ang halo-halo", level: 2, worksheet_codes: ["2H", "2I", "2J"] },
  ],
  writing: [
    { outcome_code: "w1_lines", desc_en: "Traces straight lines and curves", desc_fil: "Sinusundan ang tuwid na linya at kurba", level: 1, worksheet_codes: ["1A", "1B"] },
    { outcome_code: "w1_letters", desc_en: "Traces letters", desc_fil: "Sinusundan ang mga titik", level: 1, worksheet_codes: ["1C", "1D"] },
    { outcome_code: "w1_name", desc_en: "Traces their own name", desc_fil: "Sinusundan ang sariling pangalan", level: 1, worksheet_codes: ["1E"] },
    { outcome_code: "w2_more", desc_en: "Traces more letters and numbers", desc_fil: "Sinusundan ang mas maraming titik at numero", level: 2, worksheet_codes: ["2A", "2B", "2C"] },
    { outcome_code: "w2_words", desc_en: "Traces longer words", desc_fil: "Sinusundan ang mas mahabang salita", level: 2, worksheet_codes: ["2D"] },
    { outcome_code: "w2_review", desc_en: "Reviews a mix of tracing", desc_fil: "Sinusuri ang halu-halong pagsunod", level: 2, worksheet_codes: ["2E"] },
  ],
};
