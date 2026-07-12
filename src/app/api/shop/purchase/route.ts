import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { children, childInventory } from "@/lib/db/schema";
import { requireKidSession } from "@/lib/requireKid";
import { shopCatalog } from "@/content/shopCatalog";

const schema = z.object({ itemCode: z.string().min(1) });

// PM §9.3 — "atomic UPDATE children SET total_stars = total_stars - ? WHERE total_stars >= ?
// — reject on 0 rows." The WHERE clause is the actual concurrency guard (not a pre-read
// balance check), so two simultaneous purchases can't both succeed off a stale balance.
export async function POST(req: Request) {
  const child = await requireKidSession();
  if (!child) {
    return NextResponse.json({ error: { code: "NO_SESSION", message: "No kid session." } }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid input" } }, { status: 400 });
  }

  const item = shopCatalog.find((i) => i.item_code === parsed.data.itemCode);
  if (!item) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "No such item." } }, { status: 404 });
  }

  const [existing] = await db
    .select()
    .from(childInventory)
    .where(and(eq(childInventory.childId, child.id), eq(childInventory.itemCode, item.item_code)));
  if (existing) {
    return NextResponse.json({ error: { code: "ALREADY_OWNED", message: "Already owned." } }, { status: 409 });
  }

  const result = await db
    .update(children)
    .set({ totalStars: sql`${children.totalStars} - ${item.price}` })
    .where(and(eq(children.id, child.id), gte(children.totalStars, item.price)));

  const affectedRows = (result as unknown as [{ affectedRows: number }])[0].affectedRows;
  if (affectedRows === 0) {
    return NextResponse.json({ error: { code: "INSUFFICIENT_STARS", message: "Not enough stars yet." } }, { status: 400 });
  }

  await db.insert(childInventory).values({ childId: child.id, itemCode: item.item_code, source: "shop" });
  const [updated] = await db.select().from(children).where(eq(children.id, child.id));

  return NextResponse.json({ purchased: true, itemCode: item.item_code, totalStars: updated.totalStars });
}
