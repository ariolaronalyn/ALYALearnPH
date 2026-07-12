import seedContent from "./seedContent.json";

// Static reference data (manual §8.2 pool sources) — no matching DB table. Filters out any
// "*_EXCLUDE" entry (e.g. "gun_EXCLUDE") per the file's own safety convention.
export const wordPools = seedContent.word_pools as unknown as {
  cvc_words_level2: Record<string, string[]>;
  rhyme_pairs: [string, string][];
  tagalog_first_words: string[];
  sight_words_branch_preview: string[];
};

function stripExcluded(words: string[]): string[] {
  return words.filter((w) => !w.endsWith("_EXCLUDE"));
}

export function getCvcWords(family?: string): string[] {
  const families = wordPools.cvc_words_level2;
  const words = family ? families[family] ?? [] : Object.values(families).flat();
  return stripExcluded(words);
}

export function getAllCvcFamilies(): string[] {
  return Object.keys(wordPools.cvc_words_level2);
}

export function getRhymePairs(): [string, string][] {
  return wordPools.rhyme_pairs;
}
