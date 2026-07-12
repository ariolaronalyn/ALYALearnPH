import { sql } from "drizzle-orm";
import {
  mysqlTable,
  int,
  bigint,
  tinyint,
  smallint,
  varchar,
  datetime,
  date,
  decimal,
  json,
  boolean,
  mysqlEnum,
  index,
  uniqueIndex,
} from "drizzle-orm/mysql-core";

// Manual §4 — 16 tables, translated verbatim (ENUMs/FKs/indexes match the DDL exactly).

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  email: varchar("email", { length: 150 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }), // NULL for google-only
  phone: varchar("phone", { length: 20 }),
  role: mysqlEnum("role", ["parent", "super_admin"]).notNull().default("parent"),
  authProvider: mysqlEnum("auth_provider", ["email", "google"]).notNull().default("email"),
  googleId: varchar("google_id", { length: 100 }).unique(),
  familyPlan: mysqlEnum("family_plan", ["none", "family_bundle"]).notNull().default("none"),
  familyPlanExpiresAt: datetime("family_plan_expires_at"),
  xenditCustomerId: varchar("xendit_customer_id", { length: 100 }),
  languagePref: mysqlEnum("language_pref", ["en", "fil"]).notNull().default("fil"),
  // Additive — Phase 3: Blueprint Screen 5 requires a parent PIN re-check for level/age
  // changes, distinct from both the login password and the per-child kid-mode PIN below.
  parentPin: varchar("parent_pin", { length: 255 }),
  createdAt: datetime("created_at").default(sql`CURRENT_TIMESTAMP`),
  // drizzle-orm's `datetime` builder has no onUpdateNow() (mysql-core only exposes that on
  // `timestamp`); the manual specifies DATETIME, so ON UPDATE CURRENT_TIMESTAMP is applied at
  // the application level instead — callers must set updatedAt explicitly on every UPDATE.
  updatedAt: datetime("updated_at").default(sql`CURRENT_TIMESTAMP`),
});

export const children = mysqlTable(
  "children",
  {
    id: int("id").autoincrement().primaryKey(),
    parentId: int("parent_id").notNull().references(() => users.id),
    name: varchar("name", { length: 100 }).notNull(),
    age: tinyint("age").notNull(),
    avatar: varchar("avatar", { length: 255 }),
    pin: varchar("pin", { length: 255 }), // bcrypt if set
    dailyLimitMins: smallint("daily_limit_mins").notNull().default(30),
    timeUsedToday: smallint("time_used_today").notNull().default(0),
    // string mode — Phase 7 compares/stores this as a plain 'YYYY-MM-DD' Manila calendar date
    // (manilaDate.ts), not a JS Date's UTC-instant semantics.
    lastActiveDate: date("last_active_date", { mode: "string" }),
    streakDays: smallint("streak_days").notNull().default(0),
    totalStars: int("total_stars").notNull().default(0),
    petId: int("pet_id"), // no FK in manual DDL — avoids circular ref with pets.child_id
    plan: mysqlEnum("plan", ["free", "weekly", "monthly", "yearly"]).notNull().default("free"),
    planStatus: mysqlEnum("plan_status", ["active", "expired", "cancelled"]).notNull().default("active"),
    planExpiresAt: datetime("plan_expires_at"),
    planScope: mysqlEnum("plan_scope", ["all", "subject", "age_group"]).notNull().default("all"),
    planScopeValue: varchar("plan_scope_value", { length: 20 }),
    placementMode: mysqlEnum("placement_mode", ["age", "placement_test", "manual"]).notNull().default("age"),
    createdAt: datetime("created_at").default(sql`CURRENT_TIMESTAMP`),
    // Additive — Phase 3: manual DDL has no soft-delete column, but Blueprint Screen 5 requires
    // deletion to archive (not remove) a child's data. NULL = active; set on delete.
    archivedAt: datetime("archived_at"),
    // Additive — Phase 8: Screen 11's "moon icon only active when parent enables Bedtime Mode."
    bedtimeModeEnabled: boolean("bedtime_mode_enabled").notNull().default(false),
    // Additive — Phase 8: server-authoritative counter backing "clip caps 1-per-3-activities"
    // (manual §9.4). Incremented per completed worksheet, reset when a reward_clip is served.
    activitiesSinceRewardClip: tinyint("activities_since_reward_clip").notNull().default(0),
  },
  (table) => ({
    idxParent: index("idx_parent").on(table.parentId),
  })
);

export const progress = mysqlTable(
  "progress",
  {
    id: int("id").autoincrement().primaryKey(),
    childId: int("child_id").notNull().references(() => children.id),
    subject: mysqlEnum("subject", ["reading", "math", "writing"]).notNull(),
    level: tinyint("level").notNull(),
    worksheetCode: varchar("worksheet_code", { length: 10 }).notNull(),
    worksheetStatus: mysqlEnum("worksheet_status", ["in_progress", "passed", "failed"]).notNull(),
    bestScore: tinyint("best_score"),
    attempts: tinyint("attempts").notNull().default(0),
    masteryUnlocked: boolean("mastery_unlocked").notNull().default(false),
    traceAccuracy: tinyint("trace_accuracy"), // summary only; strokes in child_trace_logs
    levelSetBy: mysqlEnum("level_set_by", ["auto", "parent", "placement"]).notNull().default("auto"),
    suggestionPending: mysqlEnum("suggestion_pending", ["none", "move_up", "review_down"]).notNull().default("none"),
    reviewDueAt: datetime("review_due_at"), // spaced repetition (§8.3)
    completedAt: datetime("completed_at"),
    updatedAt: datetime("updated_at").default(sql`CURRENT_TIMESTAMP`), // app-level ON UPDATE (see users.updatedAt note)
  },
  (table) => ({
    uq: uniqueIndex("uq").on(table.childId, table.subject, table.worksheetCode),
    idxChild: index("idx_child").on(table.childId),
  })
);

export const sessionsLog = mysqlTable(
  // "sessions" in BP; renamed to avoid NextAuth clash
  "sessions_log",
  {
    id: int("id").autoincrement().primaryKey(),
    childId: int("child_id").notNull().references(() => children.id),
    // string mode — Phase 9 upserts by plain Manila calendar date (manilaDate.ts), same
    // conversion already applied to lastActiveDate/missionDate in Phase 7.
    sessionDate: date("session_date", { mode: "string" }).notNull(),
    startedAt: datetime("started_at"),
    endedAt: datetime("ended_at"),
    minutesSpent: smallint("minutes_spent").default(0),
    worksheetsDone: tinyint("worksheets_done").default(0),
    starsEarned: smallint("stars_earned").default(0),
    missionCompleted: boolean("mission_completed").default(false),
    rngSeed: int("rng_seed").notNull(),
  },
  (table) => ({
    idxCd: index("idx_cd").on(table.childId, table.sessionDate),
  })
);

export const payments = mysqlTable(
  "payments",
  {
    id: int("id").autoincrement().primaryKey(),
    parentId: int("parent_id").notNull().references(() => users.id),
    childId: int("child_id"),
    xenditPaymentId: varchar("xendit_payment_id", { length: 100 }).unique(),
    xenditInvoiceId: varchar("xendit_invoice_id", { length: 100 }),
    amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
    plan: varchar("plan", { length: 30 }).notNull(), // plan_code purchased
    paymentMethod: varchar("payment_method", { length: 50 }),
    status: mysqlEnum("status", ["pending", "paid", "failed", "refunded"]).default("pending"),
    paidAt: datetime("paid_at"),
    expiresAt: datetime("expires_at"),
    createdAt: datetime("created_at").default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    idxParent: index("idx_parent").on(table.parentId),
  })
);

export const stories = mysqlTable(
  "stories",
  {
    id: int("id").autoincrement().primaryKey(),
    title: varchar("title", { length: 200 }),
    titleFil: varchar("title_fil", { length: 200 }),
    category: mysqlEnum("category", [
      "learning",
      "bedtime",
      "alamat",
      "values",
      "bayani",
      "singalong",
      "animals",
      "reward_clip",
    ]),
    ageMin: tinyint("age_min"),
    ageMax: tinyint("age_max"),
    durationMins: tinyint("duration_mins"),
    language: mysqlEnum("language", ["en", "fil", "bilingual"]),
    coverUrl: varchar("cover_url", { length: 255 }),
    videoUrl: varchar("video_url", { length: 255 }),
    price: decimal("price", { precision: 8, scale: 2 }).default("0"),
    isFreeTier: boolean("is_free_tier").default(false),
    isPersonalizable: boolean("is_personalizable").default(false),
    templateSlots: json("template_slots"),
    isActive: boolean("is_active").default(true),
    createdAt: datetime("created_at").default(sql`CURRENT_TIMESTAMP`),
    // Additive — Phase 8: no video production pipeline exists, so each story is a narrated
    // illustrated slideshow instead of the produced video/cover_url the manual's DDL assumes.
    // [{ textEn, textFil, emoji, audioUrlEn, audioUrlFil }] — see storyCatalog.ts.
    pages: json("pages"),
  },
  (table) => ({
    idxCat: index("idx_cat").on(table.category),
  })
);

export const storyPurchases = mysqlTable(
  // FAMILY-WIDE by design [BP §3.7]
  "story_purchases",
  {
    id: int("id").autoincrement().primaryKey(),
    parentId: int("parent_id").notNull().references(() => users.id),
    storyId: int("story_id"),
    packType: mysqlEnum("pack_type", ["single", "pack", "library"]),
    paymentId: int("payment_id"),
    purchasedAt: datetime("purchased_at").default(sql`CURRENT_TIMESTAMP`),
  }
);

export const pets = mysqlTable("pets", {
  id: int("id").autoincrement().primaryKey(),
  childId: int("child_id").notNull().references(() => children.id),
  petType: varchar("pet_type", { length: 50 }),
  petName: varchar("pet_name", { length: 50 }),
  hatchDate: date("hatch_date"),
  stage: mysqlEnum("stage", ["egg", "baby", "teen", "adult"]).default("egg"),
  happiness: tinyint("happiness").default(100),
  xp: smallint("xp").default(0),
});

export const badges = mysqlTable("badges", {
  id: int("id").autoincrement().primaryKey(),
  childId: int("child_id").notNull().references(() => children.id),
  badgeCode: varchar("badge_code", { length: 50 }),
  badgeName: varchar("badge_name", { length: 100 }),
  badgeIcon: varchar("badge_icon", { length: 255 }),
  earnedAt: datetime("earned_at").default(sql`CURRENT_TIMESTAMP`),
  sharedByParent: boolean("shared_by_parent").default(false),
});

export const dailyMissions = mysqlTable(
  "daily_missions",
  {
    id: int("id").autoincrement().primaryKey(),
    childId: int("child_id").notNull().references(() => children.id),
    missionDate: date("mission_date", { mode: "string" }).notNull(),
    missionDesc: varchar("mission_desc", { length: 255 }),
    isCompleted: boolean("is_completed").default(false),
    completedAt: datetime("completed_at"),
    starsReward: tinyint("stars_reward").default(10),
  },
  (table) => ({
    uq: uniqueIndex("uq").on(table.childId, table.missionDate),
  })
);

export const plans = mysqlTable("plans", {
  id: int("id").autoincrement().primaryKey(),
  planCode: varchar("plan_code", { length: 30 }).notNull().unique(),
  displayName: varchar("display_name", { length: 100 }),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  billingPeriod: mysqlEnum("billing_period", ["none", "week", "month", "year"]).default("none"),
  featuresJson: json("features_json"),
  isActive: boolean("is_active").default(true),
  updatedBy: int("updated_by"),
  updatedAt: datetime("updated_at").default(sql`CURRENT_TIMESTAMP`), // app-level ON UPDATE (see users.updatedAt note)
});

export const adminActions = mysqlTable(
  // append-only; no UPDATE/DELETE grants
  "admin_actions",
  {
    id: int("id").autoincrement().primaryKey(),
    adminId: int("admin_id").notNull(),
    action: varchar("action", { length: 50 }).notNull(),
    targetType: mysqlEnum("target_type", ["user", "child", "plan", "payment", "content"]),
    targetId: int("target_id"),
    details: json("details"),
    createdAt: datetime("created_at").default(sql`CURRENT_TIMESTAMP`),
  }
);

export const questionTemplates = mysqlTable(
  "question_templates",
  {
    id: int("id").autoincrement().primaryKey(),
    subject: mysqlEnum("subject", ["reading", "math", "writing", "identification"]).notNull(),
    level: tinyint("level").notNull(),
    // Additive — the manual's DDL has no worksheet_code column on this table at all, but real
    // content (seed_content.json) organizes templates by worksheet (1A, 1B, ... MT1 for mastery
    // variants), and lessons/next's worksheet-sequencing depends on it.
    worksheetCode: varchar("worksheet_code", { length: 10 }),
    // "mixed" added: not in the manual's literal DDL, but seed_content.json's review_mix rows
    // (cross-worksheet sampling, skipped by Phase 4's renderer) use it — additive enum value.
    templateType: mysqlEnum("template_type", ["mcq", "fill_blank", "trace", "voice", "drag_drop", "tap", "mixed"]).notNull(),
    templateJson: json("template_json").notNull(),
    difficulty: tinyint("difficulty").default(1),
    createdBy: mysqlEnum("created_by", ["human", "ai"]).default("human"),
    reviewedBy: int("reviewed_by"),
    isActive: boolean("is_active").default(true),
  },
  (table) => ({
    idxPick: index("idx_pick").on(table.subject, table.level, table.isActive),
    idxWorksheet: index("idx_worksheet").on(table.subject, table.level, table.worksheetCode),
  })
);

export const contentReviewQueue = mysqlTable("content_review_queue", {
  id: int("id").autoincrement().primaryKey(),
  contentType: mysqlEnum("content_type", [
    "question_template",
    "story_script",
    "reading_passage",
    "story_episode",
  ]),
  draftJson: json("draft_json").notNull(),
  aiModel: varchar("ai_model", { length: 50 }),
  status: mysqlEnum("status", ["pending", "approved", "rejected"]).default("pending"),
  reviewerId: int("reviewer_id"),
  reviewNote: varchar("review_note", { length: 255 }),
  createdAt: datetime("created_at").default(sql`CURRENT_TIMESTAMP`),
});

export const childTraceLogs = mysqlTable(
  // heavy telemetry, kept OUT of progress [BP §3.15]
  "child_trace_logs",
  {
    id: bigint("id", { mode: "number" }).autoincrement().primaryKey(),
    childId: int("child_id").notNull().references(() => children.id),
    progressId: int("progress_id"),
    characterTraced: varchar("character_traced", { length: 20 }),
    accuracy: tinyint("accuracy"),
    strokeCount: tinyint("stroke_count"),
    durationMs: int("duration_ms"),
    strokeData: json("stroke_data"),
    createdAt: datetime("created_at").default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    idxCt: index("idx_ct").on(table.childId, table.createdAt),
  })
);

export const alyaVoiceLines = mysqlTable("alya_voice_lines", {
  id: int("id").autoincrement().primaryKey(),
  lineCode: varchar("line_code", { length: 50 }).unique(),
  category: mysqlEnum("category", ["greeting", "praise", "hint", "transition", "phonics", "bedtime", "nudge"]),
  textEn: varchar("text_en", { length: 255 }),
  textFil: varchar("text_fil", { length: 255 }),
  audioUrlEn: varchar("audio_url_en", { length: 255 }),
  audioUrlFil: varchar("audio_url_fil", { length: 255 }),
  animationState: varchar("animation_state", { length: 30 }),
});

// Additive utility table — manual §5.4 requires OTP storage (bcrypt(otp) + expires_at +
// attempt counter) but no table for it exists in the 16-table DDL above. See implementation
// plan §3 "Gap to flag."
export const passwordResets = mysqlTable(
  "password_resets",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id").notNull().references(() => users.id),
    otpHash: varchar("otp_hash", { length: 255 }).notNull(),
    expiresAt: datetime("expires_at").notNull(),
    attemptCount: tinyint("attempt_count").notNull().default(0),
    lockedUntil: datetime("locked_until"),
    createdAt: datetime("created_at").default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    idxUser: index("idx_user").on(table.userId),
  })
);

// Additive utility table — manual §6.3 requires idempotent POST /api/progress by
// client_attempt_id but no backing table exists in the DDL. One row per submission attempt;
// a replay with the same clientAttemptId returns the cached resultJson instead of reprocessing.
export const progressSubmissions = mysqlTable(
  "progress_submissions",
  {
    id: int("id").autoincrement().primaryKey(),
    clientAttemptId: varchar("client_attempt_id", { length: 100 }).notNull().unique(),
    childId: int("child_id").notNull().references(() => children.id),
    resultJson: json("result_json").notNull(),
    createdAt: datetime("created_at").default(sql`CURRENT_TIMESTAMP`),
    // Additive — Phase 9: the level suggestion engine (§8.4) needs "last 3 submissions for THIS
    // subject," which resultJson alone can't be queried by. Nullable — existing rows predate it.
    subject: mysqlEnum("subject", ["reading", "math", "writing"]),
  },
  (table) => ({
    idxChild: index("idx_child").on(table.childId),
  })
);

// Additive utility table — Phase 7 (Shop/Chest, manual §9.3) needs to track what each child
// OWNS; the manual never modeled a catalog+ownership split (shopCatalog.ts/chestLootTable.ts
// are static content, not DB rows), so this is a new table rather than a retrofit of anything.
export const childInventory = mysqlTable(
  "child_inventory",
  {
    id: int("id").autoincrement().primaryKey(),
    childId: int("child_id").notNull().references(() => children.id),
    itemCode: varchar("item_code", { length: 50 }).notNull(),
    source: mysqlEnum("source", ["shop", "chest"]).notNull(),
    acquiredAt: datetime("acquired_at").default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    idxChild2: index("idx_child2").on(table.childId),
  })
);
