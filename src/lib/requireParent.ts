import { getServerSession } from "next-auth/next";
import { authOptions } from "./auth";

type ParentSession = { parentId: number; email: string };

// Shared by every parent-facing API route in Phase 3 to avoid repeating the same
// getServerSession + role-check boilerplate in each handler.
export async function requireParentSession(): Promise<ParentSession | null> {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; email?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "parent" || !user.email) return null;
  return { parentId: Number(user.id), email: user.email };
}
