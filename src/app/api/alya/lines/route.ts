import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { alyaVoiceLines } from "@/lib/db/schema";
import { requireKidSession } from "@/lib/requireKid";

// manual §11.2 — playLine(code) needs the seeded lines; fetched once per kid session and
// cached client-side (see lib/alya.ts) rather than a request per trigger.
export async function GET() {
  const child = await requireKidSession();
  if (!child) {
    return NextResponse.json({ error: { code: "NO_SESSION", message: "No kid session." } }, { status: 401 });
  }

  const lines = await db
    .select({
      lineCode: alyaVoiceLines.lineCode,
      category: alyaVoiceLines.category,
      textEn: alyaVoiceLines.textEn,
      textFil: alyaVoiceLines.textFil,
      animationState: alyaVoiceLines.animationState,
      audioUrlEn: alyaVoiceLines.audioUrlEn,
      audioUrlFil: alyaVoiceLines.audioUrlFil,
    })
    .from(alyaVoiceLines);

  return NextResponse.json({ lines });
}
