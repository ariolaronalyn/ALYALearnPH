"use client";

import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { Logo } from "@/components/Logo";

type MemoryCard = { childName: string; minutesSpent: number; sessionDate: string };

// BP Screen 16 "Parent memory card" — a quiet reminder of recent bedtime time together.
function MemoryCards() {
  const [cards, setCards] = useState<MemoryCard[] | null>(null);

  useEffect(() => {
    fetch("/api/parent/memory-cards")
      .then((res) => res.json())
      .then((data) => setCards(data.cards ?? []));
  }, []);

  if (!cards || cards.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-sm font-medium text-gray-500">🌙 Bedtime memories</h2>
      {cards.map((c, i) => (
        <div key={i} className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm">
          You spent {c.minutesSpent} minute{c.minutesSpent === 1 ? "" : "s"} with {c.childName}{" "}
          {new Date(c.sessionDate).toLocaleDateString("en-PH", { month: "short", day: "numeric" })}. 💜
        </div>
      ))}
    </div>
  );
}

export default function ParentDashboardPage() {
  const { data: session } = useSession();

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6">
      <Logo size={40} />
      <h1 className="text-2xl font-semibold">Parent Dashboard</h1>
      <p className="text-sm text-gray-500">
        Signed in as {session?.user?.email} (role: {(session?.user as { role?: string } | undefined)?.role})
      </p>
      <p className="text-sm text-gray-400">Screens 4, 6-7, 9 land in Phases 2/4/9.</p>

      <MemoryCards />

      <a href="/app/children" className="text-sm underline">
        Manage children
      </a>
      <a href="/app/stories" className="text-sm underline">
        📚 Story Store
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
