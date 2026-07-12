import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { childInventory } from "@/lib/db/schema";
import { requireKidSession } from "@/lib/requireKid";
import { shopCatalog } from "@/content/shopCatalog";

// BP Screen 17 — stars-only catalog + which items this child already owns (owned items still
// show, so the shop doubles as a simple collection view; purchase is blocked client-side once
// owned, but /api/shop/purchase re-checks server-side too since this is just a GET).
export async function GET() {
  const child = await requireKidSession();
  if (!child) {
    return NextResponse.json({ error: { code: "NO_SESSION", message: "No kid session." } }, { status: 401 });
  }

  const owned = await db.select().from(childInventory).where(eq(childInventory.childId, child.id));
  const ownedCodes = new Set(owned.map((o) => o.itemCode));

  return NextResponse.json({
    totalStars: child.totalStars,
    items: shopCatalog.map((item) => ({ ...item, owned: ownedCodes.has(item.item_code) })),
  });
}
