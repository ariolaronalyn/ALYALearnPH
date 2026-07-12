"use client";

import { useSession, signOut } from "next-auth/react";

export default function AdminPage() {
  const { data: session } = useSession();

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">Super Admin</h1>
      <p className="text-sm text-gray-500">Signed in as {session?.user?.email}</p>
      <p className="text-sm text-gray-400">Screens 20-21 land in Phase 12.</p>
      <button onClick={() => signOut({ callbackUrl: "/login" })} className="text-sm underline">
        Log out
      </button>
    </main>
  );
}
