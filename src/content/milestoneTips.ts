// Phase 9 — Milestone tips (PM §14 / BP §1.4, §1.4.1, §1.4.2, Screen 6 "one tip per week").
// Authored content — no milestone-tip table exists in seed_content.json. Drawn from the
// Blueprint's Developmental Milestones Guide (cognitive/language/social-emotional by age),
// Motor & Physical Milestones (§1.4.1), and Filipino Socio-Cultural Milestones (§1.4.2).
export type MilestoneTip = { text_en: string; text_fil: string };

export const milestoneTips: Record<string, MilestoneTip[]> = {
  "2-3": [
    { text_en: "At 2-3, kids are in a vocabulary explosion — expect 2-3 word phrases like \"more milk!\"", text_fil: "Sa edad 2-3, sumasabog ang bokabularyo — asahan ang 2-3 salitang parirala tulad ng \"more milk!\"" },
    { text_en: "\"I do it myself!\" is a healthy sign of independence, not defiance.", text_fil: "Ang \"gagawin ko mag-isa!\" ay malusog na tanda ng kalayaan, hindi pagsuway." },
    { text_en: "Tracing at this age uses extra-thick guide paths on purpose — a fist grip on the crayon is completely normal.", text_fil: "Sinasadyang makapal ang gabay sa pagsunod sa edad na ito — normal lang ang paghawak ng crayon gamit ang kamao." },
  ],
  "3-4": [
    { text_en: "At 3-4, kids ask \"why?\" constantly — that's learning, not annoying!", text_fil: "Sa edad 3-4, palaging nagtatanong ng \"bakit?\" ang mga bata — pag-aaral iyon, hindi kayamutan!" },
    { text_en: "Mixing English and Tagalog in one sentence is a healthy bilingual milestone, not confusion.", text_fil: "Ang paghahalo ng Ingles at Tagalog sa isang pangungusap ay malusog na bilingual na milestone, hindi pagkalito." },
    { text_en: "Sharing toys and cooperating with other kids is a brand-new skill at this age — celebrate small wins.", text_fil: "Ang pagbabahagi ng laruan at pakikipagtulungan sa ibang bata ay bagong kasanayan sa edad na ito — ipagdiwang ang maliliit na tagumpay." },
  ],
  "4-5": [
    { text_en: "Counting to 10+ and telling a simple story with a beginning, middle, and end are big steps at 4-5.", text_fil: "Ang pagbilang ng 10+ at pagkukwento na may simula, gitna, at wakas ay malalaking hakbang sa edad 4-5." },
    { text_en: "A static tripod grasp (3 fingers on the pencil) usually shows up now — that's why name tracing unlocks at this stage.", text_fil: "Karaniwang lumalabas na ngayon ang tripod grip — kaya nabubuksan ang pagsunod ng pangalan sa yugtong ito." },
    { text_en: "Story characters modeling po/opo help this age group absorb respect markers naturally, through repetition.", text_fil: "Ang mga tauhan sa kwento na gumagamit ng po/opo ay tumutulong sa edad na ito na taos-pusong matutunan ang paggalang." },
  ],
  "5-6": [
    { text_en: "Writing their own name unaided and tying shoes are hallmark 5-6 milestones — tracing graduates to freehand writing around now.", text_fil: "Ang pagsulat ng sariling pangalan nang mag-isa at pagtali ng sapatos ay mahalagang milestone sa edad 5-6." },
    { text_en: "Kids this age start following rules out of cooperation, not just fear — patient, positive feedback matters more than ever.", text_fil: "Sinisimulan ng mga bata sa edad na ito na sumunod sa patakaran dahil sa pakikipagtulungan, hindi lang takot." },
    { text_en: "Helping set the table or pack away toys builds real responsibility — that's exactly what the daily mission's real-world bonus task is for.", text_fil: "Ang pagtulong maghanda ng mesa o mag-ayos ng laruan ay bumubuo ng tunay na responsibilidad." },
  ],
  "6-7": [
    { text_en: "Focusing on one task for 15+ minutes becomes possible around 6-7 — short, specific daily missions match this well.", text_fil: "Nagiging posible ang pagtutok sa isang gawain ng 15+ minuto sa edad 6-7." },
    { text_en: "A strong sense of fairness emerges now, and kids can be very self-critical after mistakes — gentle, no-shame feedback matters.", text_fil: "Lumalabas ngayon ang matinding pakiramdam ng katarungan — mahalaga ang mahinahong feedback na walang kahihiyan." },
    { text_en: "Older siblings reading along with a younger one is a genuine Filipino strength — kuya/ate teaching builds both kids up.", text_fil: "Ang pagbasa ng kuya o ate kasama ang nakababata ay tunay na lakas ng pamilyang Pilipino." },
  ],
  "7-8": [
    { text_en: "Mental math and looking at problems from multiple angles start showing up around 7-8.", text_fil: "Nagsisimulang lumabas ang mental math at iba't ibang pananaw sa problema sa edad 7-8." },
    { text_en: "Peer friendships carry real weight now — losing a game gracefully is a skill still being built, not a character flaw.", text_fil: "Mahalaga na ngayon ang pagkakaibigan — ang matalong nang tama ay kasanayang binubuo pa lang." },
  ],
  "9-10": [
    { text_en: "Reading shifts from \"learning to read\" to \"reading to learn\" around 9-10 — chapter books and multi-paragraph writing take off.", text_fil: "Lumilipat mula sa \"pag-aaral magbasa\" tungo sa \"pagbasa upang matuto\" sa edad 9-10." },
    { text_en: "Identity and \"fitting in\" start to matter a lot now — private, parent-controlled sharing keeps this a safe space.", text_fil: "Mahalaga na ngayon ang pagkakakilanlan at \"pakikisama\" — ligtas ang pribadong pagbabahagi na kontrolado ng magulang." },
  ],
  "11-12": [
    { text_en: "Abstract thinking about justice and hypotheticals (\"what if...?\") is a real cognitive leap at 11-12.", text_fil: "Malaking hakbang sa pag-iisip ang abstract na pag-iisip tungkol sa katarungan sa edad 11-12." },
    { text_en: "Mood swings and craving privacy are normal here — steady, low-pressure encouragement works better than pushing.", text_fil: "Normal lang ang pagbabago ng mood at pagnanais ng privacy — mas mabisa ang tahimik na paghikayat kaysa pamimilit." },
  ],
};

const AGE_BANDS = ["2-3", "3-4", "4-5", "5-6", "6-7", "7-8", "9-10", "11-12"];

export function ageBandFor(age: number): string {
  if (age <= 3) return "2-3";
  if (age <= 4) return "3-4";
  if (age <= 5) return "4-5";
  if (age <= 6) return "5-6";
  if (age <= 7) return "6-7";
  if (age <= 8) return "7-8";
  if (age <= 10) return "9-10";
  return "11-12";
}

function weekOfYear(date: Date): number {
  const start = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const days = Math.floor((date.getTime() - start.getTime()) / 86_400_000);
  return Math.floor(days / 7);
}

// Rotates weekly rather than showing the same tip forever — a fixed formula (no DB row needed).
export function currentMilestoneTip(age: number, now: Date = new Date()): MilestoneTip {
  const band = AGE_BANDS.includes(ageBandFor(age)) ? ageBandFor(age) : "5-6";
  const tips = milestoneTips[band];
  const index = weekOfYear(now) % tips.length;
  return tips[index];
}
