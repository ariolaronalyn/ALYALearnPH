import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { stories } from "@/lib/db/schema";
import { requireKidSession } from "@/lib/requireKid";
import { requireParentSession } from "@/lib/requireParent";
import { canAccess, isStoryUnlocked } from "@/lib/access";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const child = await requireKidSession();
  const parent = child ? null : await requireParentSession();
  if (!child && !parent) {
    return NextResponse.json({ error: { code: "NO_SESSION", message: "Login required." } }, { status: 401 });
  }

  const storyId = Number(params.id);
  const [story] = await db.select().from(stories).where(eq(stories.id, storyId));
  if (!story || !story.isActive) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Story not found." } }, { status: 404 });
  }

  const unlocked = child
    ? await canAccess(child, { kind: "story", storyId })
    : await isStoryUnlocked(parent!.parentId, storyId);
  if (!unlocked) {
    return NextResponse.json({ error: { code: "ACCESS_DENIED", message: "This story hasn't been unlocked yet." } }, { status: 403 });
  }

  return NextResponse.json({
    story: {
      id: story.id,
      title: story.title,
      titleFil: story.titleFil,
      category: story.category,
      durationMins: story.durationMins,
      pages: story.pages,
    },
  });
}
