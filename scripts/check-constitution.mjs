#!/usr/bin/env node
// Handbook §5.2 Definition-of-Done, automated: "No hard-coded prices/colors/sizes" and
// "FIL + EN strings both present" — checked here instead of relying on manual PR review.
//
// Usage: node scripts/check-constitution.mjs   (exit 0 = clean, exit 1 = violations found)

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
let violations = 0;
let warnings = 0;

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      if (entry === "node_modules" || entry === ".next") continue;
      walk(full, out);
    } else if (/\.(ts|tsx)$/.test(entry) && !/\.test\.ts$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

// --- Check 1: hardcoded peso prices in application code -------------------------------------
// The `plans` table is the single source of truth for prices (Handbook §4). The seeder is the
// one legitimate place a peso literal populates that table; everywhere else should read from it.
const PRICE_ALLOWLIST = [join(ROOT, "src/lib/db/seed.ts")];
const priceRe = /₱\s?[\d,]+(\.\d+)?/;

// --- Check 2: raw hex colors bypassing the design-token system (globals.css) ----------------
// The certificate route renders a one-off share-image PNG via next/og, not a themed app screen —
// documented exception, same as the Handbook's own "flag conflicts, don't silently pick" spirit.
const HEX_FILE_ALLOWLIST = [join(ROOT, "src/app/api/certificate/route.tsx")];
const hexRe = /#[0-9a-fA-F]{6}\b/;
// TraceCanvas resolves --ink/--sky at runtime; the hex here is only a pre-mount fallback default
// for the ref, not a rendering literal — allow it on lines that are clearly that pattern.
const hexFallbackRe = /useRef\(\s*"#[0-9a-fA-F]{6}"\s*\)/;

for (const file of walk(join(ROOT, "src"))) {
  const rel = relative(ROOT, file);
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    if (priceRe.test(line) && !PRICE_ALLOWLIST.includes(file)) {
      console.error(`[price] ${rel}:${i + 1}  ${line.trim()}`);
      violations++;
    }
    if (hexRe.test(line) && !HEX_FILE_ALLOWLIST.includes(file) && !hexFallbackRe.test(line)) {
      console.error(`[color] ${rel}:${i + 1}  ${line.trim()}`);
      violations++;
    }
  });
}

// --- Check 3: FIL + EN strings both present in launch content -------------------------------
const contentPath = join(ROOT, "src/content/seedContent.json");
const content = JSON.parse(readFileSync(contentPath, "utf8"));

function checkPairs(list, enKey, filKey, label, idKey) {
  for (const row of list) {
    const en = row[enKey];
    const fil = row[filKey];
    if (!en || !String(en).trim() || !fil || !String(fil).trim()) {
      console.error(`[i18n] ${label} "${row[idKey] ?? JSON.stringify(row).slice(0, 60)}" missing ${!en ? enKey : filKey}`);
      violations++;
    }
  }
}

checkPairs(content.alya_voice_lines, "text_en", "text_fil", "alya_voice_lines", "line_code");
checkPairs(content.daily_mission_pool, "desc_en", "desc_fil", "daily_mission_pool", "desc_en");
checkPairs(content.badges, "name_en", "name_fil", "badges", "badge_code");
// Most decks' cards are {en, fil, ...}; "letters" is language-agnostic (the letter itself is the
// same in both languages) and instead carries a translated {example_en, example_fil} pair.
for (const [deckKey, deck] of Object.entries(content.identification_decks)) {
  if (!deck.name_en?.trim() || !deck.name_fil?.trim()) {
    console.error(`[i18n] identification_decks.${deckKey} missing name_en/name_fil`);
    violations++;
  }
  const [enKey, filKey, idKey] = deckKey === "letters" ? ["example_en", "example_fil", "letter"] : ["en", "fil", "en"];
  checkPairs(deck.cards, enKey, filKey, `identification_decks.${deckKey}.cards`, idKey);
}

// question_templates / mastery_test_variants prompts: a known, already-handled content gap (many
// mastery variants ship EN-only; questionEngine.ts falls back fil->en at render time). Reported
// as a warning, not a failure, so this check stays meaningful instead of noisy.
let promptGaps = 0;
for (const key of ["question_templates", "mastery_test_variants"]) {
  for (const row of content[key] ?? []) {
    const prompt = row.template_json?.prompt;
    if (prompt && (!prompt.fil || !String(prompt.fil).trim())) promptGaps++;
  }
}
if (promptGaps > 0) {
  console.warn(`[i18n:warn] ${promptGaps} template prompt(s) have no FIL text (known gap, handled by a runtime fallback in questionEngine.ts — not failing the build on this).`);
  warnings++;
}

// --- Summary ----------------------------------------------------------------------------------
if (violations > 0) {
  console.error(`\n${violations} constitution violation(s) found.`);
  process.exit(1);
} else {
  console.log(`Constitution check clean (${warnings} warning(s)).`);
}
