// Phase 7 — Reward Shop catalog (BP Screen 17). No shop catalog exists in seed_content.json
// (only badges/decks/missions/voice-lines were provided) — this is placeholder content I
// authored to match the manual's spec (stars-only currency, 10-50 stars/item, avatar/pet/room
// categories), swappable later. "special" is the one category with a real mechanical effect
// (Streak Freeze); everything else is cosmetic. Story-theme items are skipped — Stories/Bedtime
// Mode (Phase 8) doesn't exist yet, so a "story theme" purchase would have nothing to apply to.
export type ShopItem = {
  item_code: string;
  category: "avatar" | "pet" | "room" | "special";
  name_en: string;
  name_fil: string;
  price: number;
  icon: string;
  effect?: "streak_freeze";
};

export const shopCatalog: ShopItem[] = [
  // Avatar accessories
  { item_code: "hat_party", category: "avatar", name_en: "Party Hat", name_fil: "Party Hat", price: 15, icon: "🎉" },
  { item_code: "hat_crown", category: "avatar", name_en: "Crown", name_fil: "Korona", price: 40, icon: "👑" },
  { item_code: "glasses_cool", category: "avatar", name_en: "Cool Shades", name_fil: "Cool na Salamin", price: 15, icon: "😎" },
  { item_code: "bowtie", category: "avatar", name_en: "Bowtie", name_fil: "Bowtie", price: 10, icon: "🎀" },
  { item_code: "hat_wizard", category: "avatar", name_en: "Wizard Hat", name_fil: "Sumbrero ng Mahiko", price: 25, icon: "🧙" },
  // Pet accessories
  { item_code: "pet_bow", category: "pet", name_en: "Pet Bow", name_fil: "Laso ng Alagang Hayop", price: 10, icon: "🎀" },
  { item_code: "pet_ball", category: "pet", name_en: "Bouncy Ball", name_fil: "Bola", price: 15, icon: "🎾" },
  { item_code: "pet_treat", category: "pet", name_en: "Yummy Treat", name_fil: "Masarap na Meryenda", price: 10, icon: "🍪" },
  { item_code: "pet_cape", category: "pet", name_en: "Superhero Cape", name_fil: "Kapa ng Bayani", price: 25, icon: "🦸" },
  // Room decorations
  { item_code: "room_lamp", category: "room", name_en: "Star Lamp", name_fil: "Ilawang Bituin", price: 20, icon: "⭐" },
  { item_code: "room_rug", category: "room", name_en: "Rainbow Rug", name_fil: "Bahaghari na Banig", price: 30, icon: "🌈" },
  { item_code: "room_chest", category: "room", name_en: "Toy Chest", name_fil: "Kahon ng Laruan", price: 35, icon: "🧸" },
  { item_code: "room_plant", category: "room", name_en: "Little Plant", name_fil: "Munting Halaman", price: 15, icon: "🪴" },
  // Special (mechanical effect)
  { item_code: "streak_freeze", category: "special", name_en: "Streak Freeze", name_fil: "Freeze ng Streak", price: 50, icon: "🧊", effect: "streak_freeze" },
];
