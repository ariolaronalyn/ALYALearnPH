"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";

type Child = { id: number; name: string; avatar: string | null; hasPin: boolean };

export default function SelectProfilePage() {
  const router = useRouter();
  const [children, setChildren] = useState<Child[]>([]);
  const [maxChildren, setMaxChildren] = useState(1);
  const [loading, setLoading] = useState(true);
  const [pinFor, setPinFor] = useState<number | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/children")
      .then((res) => res.json())
      .then((data) => {
        setChildren(data.children ?? []);
        setMaxChildren(data.maxChildren ?? 1);
        setLoading(false);
      });
  }, []);

  async function enterKidMode(childId: number, pinValue?: string) {
    setError(null);
    const res = await fetch("/api/kid/enter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ childId, pin: pinValue }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error?.message ?? "Something went wrong.");
      return;
    }
    router.push("/kid");
  }

  function handlePick(child: Child) {
    if (child.hasPin) {
      setPinFor(child.id);
      setPin("");
      setError(null);
    } else {
      enterKidMode(child.id);
    }
  }

  if (loading) return null;

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <Logo size={40} className="mx-auto" />
      <h1 className="text-2xl font-semibold text-center">Who's learning today?</h1>

      <div className="flex flex-wrap justify-center gap-6">
        {children.map((child) => (
          <button
            key={child.id}
            onClick={() => handlePick(child)}
            className="flex flex-col items-center gap-2"
          >
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gray-200 text-2xl">
              {child.name[0]?.toUpperCase()}
            </div>
            <span className="text-sm font-medium">{child.name}</span>
          </button>
        ))}
      </div>

      {pinFor !== null && (
        <div className="flex flex-col gap-2 rounded border border-gray-300 p-4">
          <p className="text-sm">Enter PIN for {children.find((c) => c.id === pinFor)?.name}</p>
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            className="rounded border border-gray-300 px-3 py-2"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            onClick={() => enterKidMode(pinFor, pin)}
            className="rounded bg-black px-4 py-2 text-sm font-medium text-white"
          >
            Go
          </button>
        </div>
      )}

      {children.length < maxChildren && (
        <a href="/app/children" className="text-center text-sm underline">
          + Add profile
        </a>
      )}

      <a href="/app" className="text-center text-sm text-gray-500 underline">
        Back to Parent Dashboard
      </a>
    </main>
  );
}
