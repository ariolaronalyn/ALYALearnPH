import { ImageResponse } from "next/og";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { children } from "@/lib/db/schema";
import { requireParentSession } from "@/lib/requireParent";
import { requireKidSession } from "@/lib/requireKid";
import { LEVEL_NAMES } from "@/lib/level";

async function loadOwnedChild(childId: number) {
  const kidChild = await requireKidSession();
  if (kidChild && kidChild.id === childId) return kidChild;

  const parent = await requireParentSession();
  if (!parent) return null;
  const [child] = await db.select().from(children).where(eq(children.id, childId));
  if (!child || child.parentId !== parent.parentId) return null;
  return child;
}

// manual Screen 14 — "Downloadable/shareable image: 'Sofia completed Level 2!' with date."
// Rendered via Next.js's built-in next/og ImageResponse (satori under the hood — no new
// dependency; exactly what the manual's "@vercel/og (or satori)" note describes).
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const childId = Number(searchParams.get("childId"));
  const subject = searchParams.get("subject") ?? "";
  const level = Number(searchParams.get("level"));

  if (!childId || !level) {
    return new Response("Invalid request", { status: 400 });
  }

  const child = await loadOwnedChild(childId);
  if (!child) {
    return new Response("Not found", { status: 404 });
  }

  const levelName = LEVEL_NAMES[level] ?? `Level ${level}`;
  const subjectLabel = subject.charAt(0).toUpperCase() + subject.slice(1);
  const dateLabel = new Date().toLocaleDateString("en-PH", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Manila", // PM §22.2 — all user-facing times are Asia/Manila; DB stores UTC.
  });

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #fff7ed 0%, #fef3c7 100%)",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 16,
            border: "8px solid #f59e0b",
            borderRadius: 24,
            padding: "60px 80px",
            background: "white",
          }}
        >
          <div style={{ fontSize: 28, color: "#b45309", letterSpacing: 4 }}>ALYALearn PH</div>
          <div style={{ fontSize: 22, color: "#78716c" }}>Certificate of Achievement</div>
          <div style={{ fontSize: 48, fontWeight: 700, color: "#1c1917", marginTop: 20 }}>{child.name}</div>
          <div style={{ display: "flex", fontSize: 26, color: "#44403c", marginTop: 10 }}>
            completed {subjectLabel} Level {level} — {levelName}!
          </div>
          <div style={{ fontSize: 18, color: "#a8a29e", marginTop: 20 }}>{dateLabel}</div>
        </div>
      </div>
    ),
    { width: 1000, height: 700 }
  );
}
