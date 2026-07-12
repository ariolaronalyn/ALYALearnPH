import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { stories } from "@/lib/db/schema";
import { requireKidSession } from "@/lib/requireKid";
import { requireParentSession } from "@/lib/requireParent";
import { canAccess, isStoryUnlocked } from "@/lib/access";

// PM §6.1 — "List stories visible to this child (§6.4 access rule)." Works for both a kid
// session (per-story canAccess, though story access never actually varies by child) and a
// parent session (the Story Store, Screen 8 — no single "child" in context there).
export async function GET() {
  const child = await requireKidSession();
  const parent = child ? null : await requireParentSession();
  if (!child && !parent) {
    return NextResponse.json({ error: { code: "NO_SESSION", message: "Login required." } }, { status: 401 });
  }

  const rows = await db.select().from(stories).where(eq(stories.isActive, true));

  const withUnlocked = await Promise.all(
    rows.map(async (s) => ({
      id: s.id,
      title: s.title,
      titleFil: s.titleFil,
      category: s.category,
      ageMin: s.ageMin,
      ageMax: s.ageMax,
      durationMins: s.durationMins,
      language: s.language,
      price: s.price,
      isFreeTier: s.isFreeTier,
      unlocked: child ? await canAccess(child, { kind: "story", storyId: s.id }) : await isStoryUnlocked(parent!.parentId, s.id),
    }))
  );

  return NextResponse.json({ stories: withUnlocked });
}
