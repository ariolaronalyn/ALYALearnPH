import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { children } from "./db/schema";
import { verifyKidSession } from "./kidSession";

// manual §5.3 — every kid API handler resolves the child from kid_session and verifies the
// parent_id chain; it never trusts a childId from the request body/query.
export async function requireKidSession() {
  const token = cookies().get("kid_session")?.value;
  if (!token) return null;

  const payload = await verifyKidSession(token);
  if (!payload) return null;

  const [child] = await db.select().from(children).where(eq(children.id, payload.childId));
  if (!child || child.parentId !== payload.parentId || child.archivedAt) return null;

  return child;
}
