// Phase 7 — Mystery Chest loot table (BP Screen 13 / §5.1-5.2): "70% common / 25% rare / 5%
// legendary." No loot table exists in seed_content.json — placeholder content I authored,
// swappable later. Chest payouts either grant stars directly or a free shopCatalog item (one
// item system, not two separate catalogs) so every reward is spendable/wearable the same way.
export type ChestLootEntry = {
  rarity: "common" | "rare" | "legendary";
  weight: number; // relative weight within its rarity tier, for variety
  payout: { kind: "stars"; amount: number } | { kind: "item"; item_code: string };
};

export const chestLootTable: ChestLootEntry[] = [
  // common — 70% total
  { rarity: "common", weight: 3, payout: { kind: "stars", amount: 5 } },
  { rarity: "common", weight: 3, payout: { kind: "stars", amount: 10 } },
  { rarity: "common", weight: 2, payout: { kind: "item", item_code: "pet_treat" } },
  { rarity: "common", weight: 2, payout: { kind: "item", item_code: "room_plant" } },
  // rare — 25% total
  { rarity: "rare", weight: 2, payout: { kind: "stars", amount: 20 } },
  { rarity: "rare", weight: 2, payout: { kind: "item", item_code: "pet_ball" } },
  { rarity: "rare", weight: 2, payout: { kind: "item", item_code: "room_lamp" } },
  { rarity: "rare", weight: 1, payout: { kind: "item", item_code: "bowtie" } },
  // legendary — 5% total
  { rarity: "legendary", weight: 1, payout: { kind: "item", item_code: "hat_crown" } },
  { rarity: "legendary", weight: 1, payout: { kind: "stars", amount: 50 } },
];

export const RARITY_WEIGHTS: Record<ChestLootEntry["rarity"], number> = {
  common: 70,
  rare: 25,
  legendary: 5,
};
