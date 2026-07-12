import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { stories, storyPurchases } from "@/lib/db/schema";
import { requireParentSession } from "@/lib/requireParent";
import { isStoryUnlocked } from "@/lib/access";

const schema = z.object({
  storyId: z.number().int().optional(),
  packType: z.enum(["single", "library"]),
});

// PM §6.1 "/api/store/purchase — Story purchase → Xendit invoice." Phase 2 (Xendit) was never
// built, so this instant-grants (creates the story_purchases row directly) instead of a real
// checkout — clearly a stand-in, flagged same as every other payment-shaped gap in this
// project. Swapping in a real Xendit invoice/webhook later only touches this one endpoint.
// Purchases are FAMILY-WIDE by parentId (BP §3.7), never childId.
export async function POST(req: Request) {
  const parent = await requireParentSession();
  if (!parent) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Parent login required." } }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid input" } }, { status: 400 });
  }
  const { storyId, packType } = parsed.data;

  if (packType === "single") {
    if (!storyId) {
      return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "storyId is required for a single purchase." } }, { status: 400 });
    }
    const [story] = await db.select().from(stories).where(eq(stories.id, storyId));
    if (!story || !story.isActive) {
      return NextResponse.json({ error: { code: "NOT_FOUND", message: "Story not found." } }, { status: 404 });
    }
    if (await isStoryUnlocked(parent.parentId, storyId)) {
      return NextResponse.json({ error: { code: "ALREADY_OWNED", message: "Already unlocked." } }, { status: 409 });
    }
  }

  await db.insert(storyPurchases).values({ parentId: parent.parentId, storyId: packType === "single" ? storyId : null, packType });

  return NextResponse.json({ purchased: true, packType, storyId: packType === "single" ? storyId : null });
}
