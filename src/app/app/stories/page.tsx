"use client";

import { useEffect, useState } from "react";

type Story = {
  id: number;
  title: string | null;
  titleFil: string | null;
  category: string;
  ageMin: number | null;
  ageMax: number | null;
  durationMins: number | null;
  price: string;
  isFreeTier: boolean;
  unlocked: boolean;
};

const CATEGORIES = ["all", "bedtime", "alamat", "values", "bayani", "singalong", "animals", "reward_clip"] as const;

// BP Screen 8 — Story Store (Parent View). Purchases instant-grant (no Xendit yet — see plan).
export default function StoryStorePage() {
  const [stories, setStories] = useState<Story[] | null>(null);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("all");
  const [message, setMessage] = useState<string | null>(null);
  const [purchasing, setPurchasing] = useState<number | null>(null);

  function load() {
    fetch("/api/stories")
      .then((res) => res.json())
      .then((data) => setStories(data.stories ?? []));
  }

  useEffect(load, []);

  async function handlePurchase(story: Story) {
    setMessage(null);
    setPurchasing(story.id);
    const res = await fetch("/api/store/purchase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storyId: story.id, packType: "single" }),
    });
    const data = await res.json();
    setPurchasing(null);
    if (!res.ok) {
      setMessage(data.error?.message ?? "Something went wrong.");
      return;
    }
    setMessage(`Unlocked "${story.title}" for the whole family! 🎉`);
    load();
  }

  async function handleLibraryPurchase() {
    setMessage(null);
    const res = await fetch("/api/store/purchase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ packType: "library" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error?.message ?? "Something went wrong.");
      return;
    }
    setMessage("Story Library unlocked — every story, for the whole family! 🎉");
    load();
  }

  const visible = stories?.filter((s) => category === "all" || s.category === category) ?? [];

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">📚 Story Store</h1>

      {message && <p className="rounded bg-amber-50 p-2 text-center text-sm text-amber-700">{message}</p>}

      <button
        onClick={handleLibraryPurchase}
        className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-center text-sm font-medium"
      >
        🌟 Unlock the whole Story Library (₱499/year, covers all children)
      </button>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={[
              "rounded-full border px-3 py-1 text-xs capitalize",
              category === c ? "border-black bg-black text-white" : "border-gray-300",
            ].join(" ")}
          >
            {c.replace("_", " ")}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {visible.map((story) => (
          <div key={story.id} className="flex flex-col gap-1 rounded-lg border border-gray-300 p-3">
            <p className="font-medium">{story.title}</p>
            <p className="text-xs text-gray-500">{story.titleFil}</p>
            <p className="text-xs text-gray-400">
              {story.durationMins} min · ages {story.ageMin}-{story.ageMax}
            </p>
            {story.unlocked ? (
              <span className="mt-1 self-start rounded bg-green-100 px-2 py-1 text-xs font-medium text-green-700">
                {story.isFreeTier ? "Included" : "Owned ✅"}
              </span>
            ) : (
              <button
                onClick={() => handlePurchase(story)}
                disabled={purchasing === story.id}
                className="mt-1 self-start rounded bg-black px-3 py-1 text-xs font-medium text-white disabled:opacity-40"
              >
                Buy ₱{story.price}
              </button>
            )}
          </div>
        ))}
        {stories && visible.length === 0 && <p className="col-span-2 text-sm text-gray-500">No stories in this category yet.</p>}
      </div>

      <a href="/app" className="mt-auto text-center text-sm text-gray-500 underline">
        Back to dashboard
      </a>
    </main>
  );
}
