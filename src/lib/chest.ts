import { db } from "./db";
import { childInventory } from "./db/schema";
import { chestLootTable, RARITY_WEIGHTS, type ChestLootEntry } from "@/content/chestLootTable";
import { shopCatalog } from "@/content/shopCatalog";
import { weightedPick, type Rng } from "./rng";

type Executor = Pick<typeof db, "insert">;

export type ChestResult =
  | { kind: "stars"; amount: number; rarity: ChestLootEntry["rarity"] }
  | { kind: "item"; itemCode: string; name: string; icon: string; rarity: ChestLootEntry["rarity"] };

// BP §5.1/§5.2 — "Mystery chest opens after every lesson... weighted table: 70% common, 25%
// rare, 5% legendary." Rolled server-side (never client-trusted) with the same seeded-rng
// pattern used for lesson content, so a fixed seed reproduces the same roll.
export async function rollChest(childId: number, rng: Rng, executor: Executor = db): Promise<ChestResult> {
  const rarity = weightedPick(
    rng,
    (Object.keys(RARITY_WEIGHTS) as ChestLootEntry["rarity"][]).map((r) => ({ weight: RARITY_WEIGHTS[r], value: r }))
  );
  const tierEntries = chestLootTable.filter((e) => e.rarity === rarity);
  const entry = weightedPick(rng, tierEntries.map((e) => ({ weight: e.weight, value: e })));

  const payout = entry.payout;
  if (payout.kind === "stars") {
    return { kind: "stars", amount: payout.amount, rarity };
  }

  const item = shopCatalog.find((i) => i.item_code === payout.item_code);
  if (!item) return { kind: "stars", amount: 5, rarity }; // defensive fallback if content ever drifts

  await executor.insert(childInventory).values({ childId, itemCode: item.item_code, source: "chest" });
  return { kind: "item", itemCode: item.item_code, name: item.name_en, icon: item.icon, rarity };
}
