import seedContent from "./seedContent.json";

// Static reference data — manual's 16-table DDL has no table for identification decks
// (Blueprint §1.3 "Tap & Learn"); these are pool sources for question_templates' {param}
// resolution (lib/questionEngine.ts), not DB-managed content. Unused by any endpoint until
// Phase 7/11 build Tap & Learn itself.
export type DeckCard = Record<string, string | number | boolean | undefined>;
export type Deck = { name_en: string; name_fil: string; icon: string; cards: DeckCard[] };

export const decks = seedContent.identification_decks as unknown as Record<string, Deck>;

export function getDeckCards(deckName: string): DeckCard[] {
  return decks[deckName]?.cards ?? [];
}
