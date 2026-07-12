import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

// require (not import): `import` bindings are hoisted above this file's dotenv.config() call,
// but ./index reads process.env.DATABASE_URL at module load — require() runs in place instead.
const { db } = require("./index") as typeof import("./index");
const { plans, questionTemplates, alyaVoiceLines, stories } = require("./schema") as typeof import("./schema");
const { seedSuperAdmin } = require("./seeders/superAdmin") as typeof import("./seeders/superAdmin");
const seedContent = require("../../content/seedContent.json") as typeof import("../../content/seedContent.json");
const storyCatalog = require("../../content/storyCatalog.json") as typeof import("../../content/storyCatalog.json");

const PLAN_SEEDS: (typeof plans.$inferInsert)[] = [
  { planCode: "free", displayName: "Free", price: "0.00", billingPeriod: "none" },
  { planCode: "weekly", displayName: "Weekly", price: "59.00", billingPeriod: "week" },
  { planCode: "monthly", displayName: "Monthly", price: "179.00", billingPeriod: "month" },
  { planCode: "yearly", displayName: "Yearly", price: "1499.00", billingPeriod: "year" },
  { planCode: "subject_monthly", displayName: "Single Subject", price: "99.00", billingPeriod: "month" },
  { planCode: "age_group_monthly", displayName: "Age Group", price: "129.00", billingPeriod: "month" },
  { planCode: "story_single", displayName: "Story Single", price: "39.00", billingPeriod: "none" },
  { planCode: "story_pack", displayName: "Story Pack (5)", price: "149.00", billingPeriod: "none" },
  { planCode: "story_library", displayName: "Story Library", price: "499.00", billingPeriod: "year" },
  { planCode: "family_bundle", displayName: "Family Bundle", price: "1799.00", billingPeriod: "year" },
];

async function seedPlans() {
  for (const plan of PLAN_SEEDS) {
    await db
      .insert(plans)
      .values(plan)
      .onDuplicateKeyUpdate({ set: { price: plan.price, displayName: plan.displayName } });
  }
  console.log(`Seeded ${PLAN_SEEDS.length} plans.`);
}

// manual §21 Phase 4 needs real content to render lessons against — question_templates was
// deliberately left empty in Phase 1. Loaded from seed_content.json (see implementation plan).
type SeedTemplate = {
  subject: string;
  level: number;
  worksheet_code: string;
  template_type: string;
  difficulty: number;
  template_json: Record<string, unknown>;
};

async function seedQuestionTemplates() {
  const existing = await db.select().from(questionTemplates);
  const templates = seedContent.question_templates as unknown as SeedTemplate[];
  const masteryVariants = seedContent.mastery_test_variants as unknown as SeedTemplate[];
  const all = [...templates, ...masteryVariants];

  if (existing.length >= all.length) {
    console.log(`question_templates already has ${existing.length} rows — skipping.`);
    return;
  }

  for (const t of all) {
    await db.insert(questionTemplates).values({
      subject: t.subject as "reading" | "math" | "writing" | "identification",
      level: t.level,
      worksheetCode: t.worksheet_code,
      templateType: t.template_type as "mcq" | "fill_blank" | "trace" | "voice" | "drag_drop" | "tap" | "mixed",
      templateJson: t.template_json,
      difficulty: t.difficulty,
      createdBy: "human",
    });
  }
  console.log(`Seeded ${all.length} question_templates rows (${templates.length} worksheets + ${masteryVariants.length} mastery variants).`);
}

type SeedVoiceLine = {
  line_code: string;
  category: string;
  text_en: string;
  text_fil: string;
  animation_state?: string;
  audio_url_en?: string;
  audio_url_fil?: string;
};

async function seedAlyaVoiceLines() {
  const lines = seedContent.alya_voice_lines as unknown as SeedVoiceLine[];
  for (const line of lines) {
    await db
      .insert(alyaVoiceLines)
      .values({
        lineCode: line.line_code,
        category: line.category as "greeting" | "praise" | "hint" | "transition" | "phonics" | "bedtime" | "nudge",
        textEn: line.text_en,
        textFil: line.text_fil,
        animationState: line.animation_state,
        audioUrlEn: line.audio_url_en,
        audioUrlFil: line.audio_url_fil,
      })
      .onDuplicateKeyUpdate({
        set: { textEn: line.text_en, textFil: line.text_fil, audioUrlEn: line.audio_url_en, audioUrlFil: line.audio_url_fil },
      });
  }
  console.log(`Seeded ${lines.length} alya_voice_lines rows.`);
}

// Phase 8 — placeholder story content (src/content/storyCatalog.json), no natural unique key
// on `stories` (matching manual's own DDL), so this follows seedQuestionTemplates()'s
// skip-if-already-seeded pattern rather than a per-row upsert.
async function seedStories() {
  const existing = await db.select().from(stories);
  if (existing.length >= storyCatalog.length) {
    console.log(`stories already has ${existing.length} rows — skipping.`);
    return;
  }

  for (const s of storyCatalog) {
    await db.insert(stories).values({
      title: s.title,
      titleFil: s.title_fil,
      category: s.category as "learning" | "bedtime" | "alamat" | "values" | "bayani" | "singalong" | "animals" | "reward_clip",
      ageMin: s.age_min,
      ageMax: s.age_max,
      durationMins: s.duration_mins,
      language: s.language as "en" | "fil" | "bilingual",
      price: String(s.price),
      isFreeTier: s.is_free_tier,
      pages: s.pages,
    });
  }
  console.log(`Seeded ${storyCatalog.length} stories rows.`);
}

async function main() {
  await seedPlans();
  await seedSuperAdmin();
  await seedQuestionTemplates();
  await seedAlyaVoiceLines();
  await seedStories();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
