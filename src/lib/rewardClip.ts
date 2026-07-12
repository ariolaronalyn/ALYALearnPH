import { eq } from "drizzle-orm";
import { db } from "./db";
import { children, stories } from "./db/schema";
import type { Rng } from "./rng";
import { pick } from "./rng";

type Executor = Pick<typeof db, "select" | "update">;

// PM §9.4 — "reward_clip (w1, max 1 per 3 activities)". No due-reviews/deck-gaps weighting is
// wired in (see Phase 7/8 plans — those content types don't exist yet), but reward_clip is real
// now (Phase 8 stories), so this piece of the One-Tap-Next spec gets built here.
export async function incrementRewardClipCounter(childId: number, executor: Executor = db): Promise<void> {
  const [child] = await executor.select().from(children).where(eq(children.id, childId));
  if (!child) return;
  await executor
    .update(children)
    .set({ activitiesSinceRewardClip: (child.activitiesSinceRewardClip ?? 0) + 1 })
    .where(eq(children.id, childId));
}

export type RewardClipStory = { id: number; title: string | null; titleFil: string | null; pages: unknown };

// Returns null (and leaves the counter untouched) if fewer than 3 activities have happened
// since the last clip, or if no reward_clip content exists. Resets the counter to 0 on serve.
export async function maybeServeRewardClip(childId: number, rng: Rng, executor: Executor = db): Promise<RewardClipStory | null> {
  const [child] = await executor.select().from(children).where(eq(children.id, childId));
  if (!child || (child.activitiesSinceRewardClip ?? 0) < 3) return null;

  const clips = await executor.select().from(stories).where(eq(stories.category, "reward_clip"));
  if (clips.length === 0) return null;

  const clip = pick(rng, clips);
  await executor.update(children).set({ activitiesSinceRewardClip: 0 }).where(eq(children.id, childId));
  return { id: clip.id, title: clip.title, titleFil: clip.titleFil, pages: clip.pages };
}
