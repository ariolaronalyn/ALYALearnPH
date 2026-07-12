"use client";

import { useSession, signOut } from "next-auth/react";
import { Logo } from "@/components/Logo";

export default function ParentDashboardPage() {
  const { data: session } = useSession();

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6">
      <Logo size={40} />
      <h1 className="text-2xl font-semibold">Parent Dashboard</h1>
      <p className="text-sm text-gray-500">
        Signed in as {session?.user?.email} (role: {(session?.user as { role?: string } | undefined)?.role})
      </p>
      <p className="text-sm text-gray-400">Screens 4, 6-9 land in Phases 2/4-9.</p>
      <a href="/app/children" className="text-sm underline">
        Manage children
      </a>
      <a href="/select-profile" className="text-sm underline">
        Switch to Kid Mode
      </a>
      <button onClick={() => signOut({ callbackUrl: "/login" })} className="text-sm underline">
        Log out
      </button>
    </main>
  );
}
