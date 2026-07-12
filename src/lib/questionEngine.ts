import { getDeckCards, type DeckCard } from "@/content/decks";
import { getCvcWords, getRhymePairs } from "@/content/wordPools";
import { type Rng, randInt, pick, shuffle, sample } from "./rng";

export type TileRender = "letter" | "lowercase" | "picture" | "text" | "icon";

export type Tile = {
  id: string;
  label: string;
  render: TileRender;
  emoji?: string;
};

export type DragZone = { id: string; label: string; emoji?: string };

export type ResolvedQuestion = {
  mode: "select-one" | "select-all" | "select-in-order" | "drag-pairs" | "drag-collect";
  promptEn: string;
  promptFil: string;
  tiles: Tile[];
  correctTileIds: string[]; // select-in-order: this array's ORDER is the required tap sequence
  groups?: { label: string; count: number }[]; // visual context for compare_groups/more_or_less
  zones?: DragZone[]; // drag-pairs / drag-collect only
  pairs?: Record<string, string>; // drag-pairs only: draggable tileId -> correct zoneId
  targetCount?: number; // drag-collect only (count_out_exactly) — exact count required
};

type PoolItem = { value: string; emoji?: string; fil?: string };

type TemplateRow = {
  id: number;
  subject: string;
  level: number;
  templateJson: Record<string, unknown>;
};

// ---- pool resolution --------------------------------------------------------------------

function letterRange(start: string, end: string): string[] {
  const out: string[] = [];
  for (let c = start.charCodeAt(0); c <= end.charCodeAt(0); c++) out.push(String.fromCharCode(c));
  return out;
}

function deckCardToPoolItem(deckName: string, card: DeckCard): PoolItem {
  if (deckName === "letters") {
    return { value: String(card.letter) };
  }
  return { value: String(card.en), emoji: card.emoji as string | undefined, fil: card.fil as string | undefined };
}

function getNamedDeckPool(name: string): PoolItem[] {
  return getDeckCards(name).map((c) => deckCardToPoolItem(name, c));
}

const NAMED_DECKS = new Set(["animals", "colors", "fruits", "shapes", "letters"]);

// Some mastery-pool ("harder variant") rows write a param as a bare pool string instead of the
// regular templates' `{ pool: "..." }` shape (e.g. vowel_listen's params.vowel). Handles both.
function poolSpecOf(param: unknown): string | undefined {
  if (typeof param === "string") return param;
  if (param && typeof param === "object" && "pool" in param) return (param as { pool?: string }).pool;
  return undefined;
}

// Handles exactly the pool string patterns present in question_templates/mastery variants
// (manual §8.2 sketches this conceptually; the real templates need it implemented).
export function getPoolItems(poolStr: string): PoolItem[] {
  const trimmed = poolStr.trim();

  if (trimmed.includes("|")) {
    return trimmed.split("|").flatMap((p) => getPoolItems(p.trim()));
  }

  const bracket = trimmed.match(/^(\w+)\[(.+)\]$/);
  if (bracket) {
    const [, kind, inner] = bracket;
    if (kind === "letters" && /^[A-Z]-[A-Z]$/.test(inner)) {
      const [start, end] = inner.split("-");
      const range = new Set(letterRange(start, end));
      return getDeckCards("letters")
        .filter((c) => range.has(String(c.letter)))
        .map((c) => deckCardToPoolItem("letters", c));
    }
    const wanted = new Set(inner.split(",").map((s) => s.trim()));
    return getDeckCards(kind)
      .filter((c) => wanted.has(String(c.en)))
      .map((c) => deckCardToPoolItem(kind, c));
  }

  if (trimmed.startsWith("cvc_words_level2")) {
    return getCvcWords().map((w) => ({ value: w }));
  }

  if (trimmed.includes(",") && !NAMED_DECKS.has(trimmed)) {
    return trimmed.split(",").map((v) => ({ value: v.trim() }));
  }

  if (NAMED_DECKS.has(trimmed)) return getNamedDeckPool(trimmed);

  return [{ value: trimmed }];
}

function findEmojiForWord(word: string): string | undefined {
  for (const deck of ["fruits", "animals", "colors", "shapes"]) {
    const card = getDeckCards(deck).find((c) => String(c.en).toLowerCase() === word.toLowerCase());
    if (card) return card.emoji as string | undefined;
  }
  return undefined;
}

// ---- distractor generation --------------------------------------------------------------

const CONFUSABLE_LETTERS: Record<string, string[]> = {
  B: ["D", "P"],
  D: ["B", "P"],
  P: ["B", "D", "Q"],
  Q: ["P", "G"],
  M: ["W", "N"],
  W: ["M"],
  N: ["M"],
  O: ["Q", "D"],
  G: ["Q"],
};

function generateDistractors(strategy: string | undefined, answer: PoolItem, pool: PoolItem[], count: number, rng: Rng): PoolItem[] {
  if (count <= 0) return [];
  const others = pool.filter((p) => p.value !== answer.value);

  switch (strategy) {
    case "near_number": {
      const n = Number(answer.value);
      const seen = new Set<number>([n]);
      const out: PoolItem[] = [];
      let tries = 0;
      while (out.length < count && tries < 30) {
        const delta = randInt(rng, 1, 3) * (rng() < 0.5 ? -1 : 1);
        const val = n + delta;
        if (val >= 0 && !seen.has(val)) {
          seen.add(val);
          out.push({ value: String(val) });
        }
        tries++;
      }
      return out;
    }
    case "other_vowels": {
      const vowels = ["A", "E", "I", "O", "U"].filter((v) => v !== answer.value);
      return sample(rng, vowels, count).map((v) => ({ value: v }));
    }
    case "different_first_letter": {
      const firstOf = (s: string) => s[0]?.toUpperCase();
      const filtered = others.filter((o) => firstOf(o.value) !== firstOf(answer.value));
      return sample(rng, filtered.length >= count ? filtered : others, count);
    }
    case "different_sound_letters": {
      const targetFirst = answer.value[0]?.toUpperCase();
      const letterPool = getDeckCards("letters").filter((c) => c.letter !== targetFirst);
      return sample(rng, letterPool, count).map((c) => ({ value: String(c.letter) }));
    }
    case "visually_similar":
    case "visually_similar_lowercase": {
      const confusable = CONFUSABLE_LETTERS[answer.value.toUpperCase()] ?? [];
      const lower = strategy === "visually_similar_lowercase";
      const out: PoolItem[] = confusable.map((v) => ({ value: lower ? v.toLowerCase() : v }));
      while (out.length < count) {
        const candidate = pick(rng, others);
        if (!out.some((o) => o.value === candidate.value)) out.push(candidate);
      }
      return out.slice(0, count);
    }
    case "other_colors_same_object":
    case "same_pool":
    case "same_category":
    case "random_excluding_answer":
    default:
      return sample(rng, others, count);
  }
}

// ---- tile building ------------------------------------------------------------------------

function renderFromOptions(optionsRender: unknown): TileRender {
  if (optionsRender === "lowercase") return "lowercase";
  if (optionsRender === "picture" || optionsRender === "picture+audio") return "picture";
  if (optionsRender === "icons") return "icon";
  if (optionsRender === "letters") return "letter";
  return "text";
}

function buildTile(item: PoolItem, index: number, render: TileRender): Tile {
  const label = render === "lowercase" ? item.value.toLowerCase() : render === "letter" ? item.value.toUpperCase() : item.value;
  return { id: String(index), label, render, emoji: item.emoji };
}

function substitute(text: string, ctx: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (_, key) => ctx[key] ?? `{${key}}`);
}

function selectOne(promptEn: string, promptFil: string, tiles: Tile[], correctId: string): ResolvedQuestion {
  return { mode: "select-one", promptEn, promptFil, tiles, correctTileIds: [correctId] };
}

// ---- per-mechanic resolvers -----------------------------------------------------------------

type Ctx = Record<string, string>;

function simpleSelectOne(
  template: TemplateRow,
  rng: Rng,
  answerPool: PoolItem[],
  answer: PoolItem,
  render: TileRender,
  ctx: Ctx
): ResolvedQuestion {
  const tj = template.templateJson as { prompt?: { en: string; fil: string }; options?: Record<string, unknown> };
  const options = tj.options ?? {};
  const count = (options.count as number) ?? 2;
  const distractors = generateDistractors(options.distractors as string | undefined, answer, answerPool, count - 1, rng);
  const items = shuffle(rng, [answer, ...distractors]);
  const tiles = items.map((item, i) => buildTile(item, i, render));
  const correctIndex = items.findIndex((item) => item === answer); // reference identity, not value
  // mastery-pool rows are frequently English-only (unlike bilingual regular templates) — fall
  // back to the English prompt rather than crash on a missing `fil` key.
  const prompt = tj.prompt ?? { en: "", fil: "" };
  const promptFil = prompt.fil || prompt.en;
  return selectOne(substitute(prompt.en, ctx), substitute(promptFil, ctx), tiles, tiles[correctIndex].id);
}

function resolveByMechanic(template: TemplateRow, rng: Rng, childName: string): ResolvedQuestion {
  const tj = template.templateJson as {
    mechanic: string;
    prompt?: { en: string; fil: string };
    params?: Record<string, unknown>;
    options?: Record<string, unknown>;
  };
  const mechanic = tj.mechanic;
  const params = (tj.params ?? {}) as Record<string, { pool?: string; min?: number; max?: number }>;
  const options = tj.options ?? {};
  // mastery-pool rows are frequently English-only — fall back fil->en at the source so every
  // mechanic case below can read prompt.fil safely without its own null-check.
  const rawPrompt = tj.prompt ?? { en: "", fil: "" };
  const prompt = { en: rawPrompt.en, fil: rawPrompt.fil || rawPrompt.en };
  const render = renderFromOptions(options.render);

  switch (mechanic) {
    case "letter_sound_tap": {
      const pool = getPoolItems(params.letter.pool!);
      const answer = pick(rng, pool);
      const card = getDeckCards("letters").find((c) => c.letter === answer.value);
      return simpleSelectOne(template, rng, pool, answer, "letter", { sound: String(card?.sound ?? ""), letter: answer.value });
    }
    case "same_letter_match": {
      const pool = getPoolItems(params.letter.pool!);
      const answer = pick(rng, pool);
      return simpleSelectOne(template, rng, pool, answer, "letter", { letter: answer.value });
    }
    case "first_letter_picture": {
      const letterPool = getPoolItems(params.letter.pool!);
      const answerLetter = pick(rng, letterPool);
      const cards = getDeckCards("letters");
      const answerCard = cards.find((c) => c.letter === answerLetter.value)!;
      const answerItem: PoolItem = { value: answerCard.letter as string, emoji: answerCard.emoji as string };
      const pool: PoolItem[] = cards.map((c) => ({ value: c.letter as string, emoji: c.emoji as string }));
      const count = (options.count as number) ?? 2;
      const distractors = generateDistractors("different_first_letter", answerItem, pool, count - 1, rng);
      const items = shuffle(rng, [answerItem, ...distractors]);
      const tiles = items.map((item, i) => ({ id: String(i), label: "", render: "picture" as const, emoji: item.emoji }));
      const correctIndex = items.findIndex((item) => item === answerItem);
      return selectOne(substitute(prompt.en, { letter: answerLetter.value }), substitute(prompt.fil, { letter: answerLetter.value }), tiles, tiles[correctIndex].id);
    }
    case "odd_one_out": {
      const full = getPoolItems(poolSpecOf(params.letter) ?? "letters[A-Z]");
      const letter = pick(rng, full);
      let odd = pick(rng, full);
      let tries = 0;
      while (odd.value === letter.value && tries < 20) {
        odd = pick(rng, full);
        tries++;
      }
      const items: PoolItem[] = [letter, letter, letter, odd];
      const shuffled = shuffle(rng, items);
      const tiles = shuffled.map((item, i) => buildTile(item, i, "letter"));
      // reference identity (not value) picks out the one odd tile, since `letter` repeats 3x
      const correctTile = tiles[shuffled.findIndex((item) => item === odd)];
      return selectOne(prompt.en, prompt.fil, tiles, correctTile.id);
    }
    case "letters_in_my_name": {
      const nameLetters = Array.from(new Set(childName.toUpperCase().replace(/[^A-Z]/g, "").split("")));
      const alphabet = letterRange("A", "Z").filter((l) => !nameLetters.includes(l));
      const fillerCount = Math.max(0, 6 - nameLetters.length);
      const fillers = sample(rng, alphabet, fillerCount);
      const allLetters = shuffle(rng, [...nameLetters, ...fillers]);
      const tiles = allLetters.map((l, i) => ({ id: String(i), label: l, render: "letter" as const }));
      const correctTileIds = tiles.filter((t) => nameLetters.includes(t.label)).map((t) => t.id);
      return {
        mode: "select-all",
        promptEn: substitute(prompt.en, { child_name: childName }),
        promptFil: substitute(prompt.fil, { child_name: childName }),
        tiles,
        correctTileIds,
      };
    }
    case "tap_to_count": {
      const n = randInt(rng, params.n.min ?? 1, params.n.max ?? 3);
      const objectPool = getPoolItems(params.object.pool!);
      const object = pick(rng, objectPool);
      const tiles = Array.from({ length: n }, (_, i) => ({ id: String(i), label: object.value, render: "picture" as const, emoji: object.emoji }));
      return {
        mode: "select-all",
        promptEn: substitute(prompt.en, { object: object.value }),
        promptFil: substitute(prompt.fil, { object: object.value }),
        tiles,
        correctTileIds: tiles.map((t) => t.id),
      };
    }
    case "numeral_tap": {
      const n = randInt(rng, params.n.min ?? 1, params.n.max ?? 5);
      const answer: PoolItem = { value: String(n) };
      const pool = Array.from({ length: (params.n.max ?? 5) + 1 }, (_, i) => ({ value: String(i) }));
      return simpleSelectOne(template, rng, pool, answer, "text", { n: String(n) });
    }
    case "more_or_less": {
      // mastery variant omits params.a/b/object entirely (a free-text "a,b" hint instead) —
      // fall back to the same defaults the regular version would use.
      const a = randInt(rng, params.a?.min ?? 1, params.a?.max ?? 5);
      let b = randInt(rng, params.b?.min ?? 1, params.b?.max ?? 5);
      let tries = 0;
      while (b === a && tries < 20) {
        b = randInt(rng, params.b?.min ?? 1, params.b?.max ?? 5);
        tries++;
      }
      const objectPool = getPoolItems(poolSpecOf(params.object) ?? "fruits");
      const object = pick(rng, objectPool);
      const tiles: Tile[] = [
        { id: "A", label: `${a} ${object.value}`, render: "text" },
        { id: "B", label: `${b} ${object.value}`, render: "text" },
      ];
      const correctId = a > b ? "A" : "B";
      return {
        mode: "select-one",
        promptEn: substitute(prompt.en, { object: object.value }),
        promptFil: substitute(prompt.fil, { object: object.value }),
        tiles,
        correctTileIds: [correctId],
        groups: [
          { label: "A", count: a },
          { label: "B", count: b },
        ],
      };
    }
    case "shape_tap": {
      const pool = getPoolItems(params.shape.pool!);
      const answer = pick(rng, pool);
      return simpleSelectOne(template, rng, pool, answer, "icon", { shape: answer.value });
    }
    case "color_tap": {
      // mastery variant ("two_attributes") omits params.color/object — falls back to the
      // standard single-attribute version rather than modeling the harder combined-match.
      const colorPool = getPoolItems(poolSpecOf(params.color) ?? "colors");
      const answer = pick(rng, colorPool);
      const objectPool = getPoolItems(poolSpecOf(params.object) ?? "fruits");
      const object = pick(rng, objectPool);
      return simpleSelectOne(template, rng, colorPool, answer, "icon", { color: answer.value, object: object.value });
    }
    case "count_then_numeral": {
      const n = randInt(rng, params.n?.min ?? 1, params.n?.max ?? 5);
      const objectPool = getPoolItems(poolSpecOf(params.object) ?? "animals");
      const object = pick(rng, objectPool);
      const answer: PoolItem = { value: String(n) };
      const pool = Array.from({ length: (params.n?.max ?? 5) + 1 }, (_, i) => ({ value: String(i) }));
      return simpleSelectOne(template, rng, pool, answer, "text", { n: String(n), object: object.value });
    }
    case "first_sound_listen": {
      const wordPool = getPoolItems(params.word.pool!);
      const word = pick(rng, wordPool);
      const answerLetter: PoolItem = { value: word.value[0].toUpperCase() };
      const alphabetPool = letterRange("A", "Z").map((l) => ({ value: l }));
      return simpleSelectOne(template, rng, alphabetPool, answerLetter, "letter", { word: word.value });
    }
    case "case_match": {
      const pool = getPoolItems(params.letter.pool!);
      const answer = pick(rng, pool);
      return simpleSelectOne(template, rng, pool, answer, "lowercase", { letter: answer.value });
    }
    case "picture_word_match": {
      const wordPool = getPoolItems(params.word.pool!);
      const answer = pick(rng, wordPool);
      const answerItem: PoolItem = { value: answer.value, emoji: answer.emoji ?? findEmojiForWord(answer.value) };
      const count = (options.count as number) ?? 2;
      const distractors = generateDistractors("same_category", answerItem, wordPool.map((w) => ({ value: w.value, emoji: w.emoji ?? findEmojiForWord(w.value) })), count - 1, rng);
      const items = shuffle(rng, [answerItem, ...distractors]);
      const tiles = items.map((item, i) => ({ id: String(i), label: "", render: "picture" as const, emoji: item.emoji }));
      const correctIndex = items.findIndex((item) => item === answerItem);
      return selectOne(substitute(prompt.en, { word: answer.value }), substitute(prompt.fil, { word: answer.value }), tiles, tiles[correctIndex].id);
    }
    case "beginning_letter": {
      const wordPool = getPoolItems(params.word.pool!);
      const word = pick(rng, wordPool);
      const answerLetter: PoolItem = { value: word.value[0].toUpperCase() };
      const alphabetPool = letterRange("A", "Z").map((l) => ({ value: l }));
      return simpleSelectOne(template, rng, alphabetPool, answerLetter, "letter", { word: word.value });
    }
    case "rhyme_listen": {
      const pairs = getRhymePairs();
      const [word, rhyme] = pick(rng, pairs);
      const otherPairs = pairs.filter(([a]) => a !== word);
      const [, distractorWord] = pick(rng, otherPairs);
      const answerItem: PoolItem = { value: rhyme, emoji: findEmojiForWord(rhyme) };
      const distractorItem: PoolItem = { value: distractorWord, emoji: findEmojiForWord(distractorWord) };
      const items = shuffle(rng, [answerItem, distractorItem]);
      const tiles = items.map((item, i) => ({ id: String(i), label: item.emoji ? "" : item.value, render: "picture" as const, emoji: item.emoji }));
      const correctIndex = items.findIndex((item) => item === answerItem);
      return selectOne(substitute(prompt.en, { word }), substitute(prompt.fil, { word }), tiles, tiles[correctIndex].id);
    }
    case "vowel_listen": {
      const pool = getPoolItems(poolSpecOf(params.vowel) ?? "A,E,I,O,U");
      const answer = pick(rng, pool);
      return simpleSelectOne(template, rng, pool, answer, "letter", { sound: answer.value });
    }
    case "what_comes_next": {
      const a = randInt(rng, params.a.min ?? 1, params.a.max ?? 7);
      const answer: PoolItem = { value: String(a + 3) };
      const pool = Array.from({ length: a + 10 }, (_, i) => ({ value: String(i) }));
      return simpleSelectOne(template, rng, pool, answer, "text", { a: String(a), "a+1": String(a + 1), "a+2": String(a + 2) });
    }
    case "compare_groups": {
      // mastery variant omits params.a/b (a free-text "a,b" hint instead, "includes equal case"
      // — already possible below since a and b aren't forced distinct).
      const a = randInt(rng, params.a?.min ?? 1, params.a?.max ?? 10);
      const b = randInt(rng, params.b?.min ?? 1, params.b?.max ?? 10);
      const answerLabel = a > b ? "more" : a < b ? "less" : "same";
      const tiles: Tile[] = ["more", "less", "same"].map((label, i) => ({ id: String(i), label, render: "text" }));
      const correctId = tiles.find((t) => t.label === answerLabel)!.id;
      return {
        mode: "select-one",
        promptEn: prompt.en,
        promptFil: prompt.fil,
        tiles,
        correctTileIds: [correctId],
        groups: [
          { label: "A", count: a },
          { label: "B", count: b },
        ],
      };
    }
    case "ab_pattern": {
      const shapePool = getNamedDeckPool("shapes");
      const a = pick(rng, shapePool);
      let b = pick(rng, shapePool);
      let tries = 0;
      while (b.value === a.value && tries < 20) {
        b = pick(rng, shapePool);
        tries++;
      }
      const patternType = pick(rng, ["AB", "ABB", "AAB"]);
      const unit = patternType === "AB" ? [a, b] : patternType === "ABB" ? [a, b, b] : [a, a, b];
      const length = (options.length as number) ?? 4;
      const sequence = Array.from({ length }, (_, i) => unit[i % unit.length]);
      const answer = unit[length % unit.length];
      const distractor = answer === a ? b : a;
      const items = shuffle(rng, [answer, distractor]);
      const tiles = items.map((item, i) => ({ id: String(i), label: "", render: "icon" as const, emoji: item.emoji }));
      const correctIndex = items.findIndex((item) => item === answer);
      return {
        mode: "select-one",
        promptEn: `${prompt.en} ${sequence.map((s) => s.emoji).join(" ")} __`,
        promptFil: `${prompt.fil} ${sequence.map((s) => s.emoji).join(" ")} __`,
        tiles,
        correctTileIds: [tiles[correctIndex].id],
      };
    }
    case "shape_match_drag": {
      const shapePool = getNamedDeckPool("shapes");
      const chosen = sample(rng, shapePool, 3);
      const tiles: Tile[] = chosen.map((item, i) => ({ id: `d${i}`, label: "", render: "icon", emoji: item.emoji }));
      const shuffledZoneOrder = shuffle(
        rng,
        chosen.map((item, i) => ({ item, tileId: `d${i}` }))
      );
      const zones: DragZone[] = shuffledZoneOrder.map((z, i) => ({ id: `z${i}`, label: "", emoji: z.item.emoji }));
      const pairs: Record<string, string> = {};
      shuffledZoneOrder.forEach((z, zi) => {
        pairs[z.tileId] = `z${zi}`;
      });
      return {
        mode: "drag-pairs",
        promptEn: prompt.en,
        promptFil: prompt.fil,
        tiles,
        correctTileIds: tiles.map((t) => t.id),
        zones,
        pairs,
      };
    }
    case "sort_by_color": {
      // mastery variant omits params.color (uses numeric colors/items knobs instead) — falls
      // back to the standard pool + item count rather than modeling the harder "sort ALL" case.
      const colorPool = getPoolItems(poolSpecOf(params.color) ?? "colors");
      const target = pick(rng, colorPool);
      const totalItems = typeof (params as unknown as { items?: number }).items === "number"
        ? (params as unknown as { items: number }).items
        : 4;
      const correctCount = randInt(rng, 2, 3);
      const fillerPool = colorPool.filter((c) => c.value !== target.value);
      const fillers = sample(rng, fillerPool, Math.max(0, totalItems - correctCount));
      const correctItems = Array.from({ length: correctCount }, () => target);
      const allItems = shuffle(rng, [...correctItems, ...fillers]);
      const tiles: Tile[] = allItems.map((item, i) => ({ id: String(i), label: "", render: "icon", emoji: item.emoji }));
      const correctTileIds = tiles.filter((_, i) => allItems[i].value === target.value).map((t) => t.id);
      const zones: DragZone[] = [{ id: "basket", label: "Basket", emoji: "🧺" }];
      return {
        mode: "drag-collect",
        promptEn: substitute(prompt.en, { color: target.value }),
        promptFil: substitute(prompt.fil, { color: target.value }),
        tiles,
        correctTileIds,
        zones,
      };
    }
    case "count_out_exactly": {
      const n = randInt(rng, params.n.min ?? 2, params.n.max ?? 10);
      const available = n + randInt(rng, 2, 4);
      const tiles: Tile[] = Array.from({ length: available }, (_, i) => ({ id: String(i), label: "", render: "icon", emoji: "🐟" }));
      const zones: DragZone[] = [{ id: "bowl", label: "Bowl", emoji: "🥣" }];
      return {
        mode: "drag-collect",
        promptEn: substitute(prompt.en, { n: String(n) }),
        promptFil: substitute(prompt.fil, { n: String(n) }),
        tiles,
        correctTileIds: [], // no identity filter — any item counts; only the exact count matters
        zones,
        targetCount: n,
      };
    }
    case "count_match_numeral": {
      const counts = new Set<number>();
      while (counts.size < 3) counts.add(randInt(rng, 1, 10));
      const countList = Array.from(counts);
      const objectPool = getNamedDeckPool("fruits");
      const object = pick(rng, objectPool);
      const tiles: Tile[] = countList.map((n, i) => ({ id: `n${i}`, label: String(n), render: "text" }));
      const shuffledZones = shuffle(
        rng,
        countList.map((n, i) => ({ n, tileId: `n${i}` }))
      );
      const zones: DragZone[] = shuffledZones.map((z, i) => ({
        id: `z${i}`,
        label: (object.emoji ? `${object.emoji} `.repeat(z.n).trim() : String(z.n)) || String(z.n),
      }));
      const pairs: Record<string, string> = {};
      shuffledZones.forEach((z, zi) => {
        pairs[z.tileId] = zones[zi].id;
      });
      return {
        mode: "drag-pairs",
        promptEn: prompt.en,
        promptFil: prompt.fil,
        tiles,
        correctTileIds: tiles.map((t) => t.id),
        zones,
        pairs,
      };
    }
    case "sound_sequence": {
      // mastery-only: 2 target letters (tap in the spoken order) + 2 filler letters
      const alphabet = letterRange("A", "Z").map((l) => ({ value: l }));
      const targets = sample(rng, alphabet, 2);
      const fillerPool = alphabet.filter((l) => !targets.includes(l));
      const fillers = sample(rng, fillerPool, 2);
      const allItems = shuffle(rng, [...targets, ...fillers]);
      const tiles = allItems.map((item, i) => buildTile(item, i, "letter"));
      const correctTileIds = targets.map((t) => tiles[allItems.findIndex((item) => item === t)].id);
      return {
        mode: "select-in-order",
        promptEn: prompt.en,
        promptFil: prompt.fil || prompt.en,
        tiles,
        correctTileIds,
      };
    }
    case "what_comes_before": {
      // mastery-only: mirrors what_comes_next; no distractors field in the content, but this is
      // clearly a numeric-adjacency question like its sibling, so near_number is hardcoded.
      const a = randInt(rng, params.a.min ?? 2, params.a.max ?? 10);
      const answer: PoolItem = { value: String(a - 1) };
      const pool = Array.from({ length: (params.a.max ?? 10) + 5 }, (_, i) => ({ value: String(i) }));
      const count = (options.count as number) ?? 4;
      const distractors = generateDistractors("near_number", answer, pool, count - 1, rng);
      const items = shuffle(rng, [answer, ...distractors]);
      const tiles = items.map((item, i) => buildTile(item, i, "text"));
      const correctIndex = items.findIndex((item) => item === answer);
      return selectOne(
        substitute(prompt.en, { a: String(a) }),
        substitute(prompt.fil || prompt.en, { a: String(a) }),
        tiles,
        tiles[correctIndex].id
      );
    }
    default:
      throw new Error(`questionEngine: unhandled mechanic "${mechanic}"`);
  }
}

export function resolveQuestion(template: TemplateRow, rng: Rng, childName: string): ResolvedQuestion {
  return resolveByMechanic(template, rng, childName);
}
