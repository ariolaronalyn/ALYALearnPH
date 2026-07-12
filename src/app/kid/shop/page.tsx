"use client";

import { useEffect, useState } from "react";

type ShopItem = {
  item_code: string;
  category: "avatar" | "pet" | "room" | "special";
  name_en: string;
  name_fil: string;
  price: number;
  icon: string;
  owned: boolean;
};

const CATEGORY_LABEL: Record<ShopItem["category"], string> = {
  avatar: "Avatar",
  pet: "Pet",
  room: "Room",
  special: "Special",
};

// BP Screen 17 — stars-only currency, never real money. 10-50 stars/item.
export default function ShopPage() {
  const [items, setItems] = useState<ShopItem[] | null>(null);
  const [totalStars, setTotalStars] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [purchasing, setPurchasing] = useState<string | null>(null);

  function load() {
    fetch("/api/shop/items")
      .then((res) => res.json())
      .then((data) => {
        setItems(data.items);
        setTotalStars(data.totalStars);
      });
  }

  useEffect(load, []);

  async function handlePurchase(item: ShopItem) {
    setMessage(null);
    setPurchasing(item.item_code);
    const res = await fetch("/api/shop/purchase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemCode: item.item_code }),
    });
    const data = await res.json();
    setPurchasing(null);
    if (!res.ok) {
      setMessage(data.error?.message ?? "Something went wrong.");
      return;
    }
    setMessage(`Got it! ${item.icon} ${item.name_en}`);
    load();
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">🛍️ Reward Shop</h1>
        <div className="text-xl font-semibold">⭐ {totalStars}</div>
      </div>

      {message && <p className="rounded bg-amber-50 p-2 text-center text-sm text-amber-700">{message}</p>}

      <div className="grid grid-cols-2 gap-3">
        {items?.map((item) => (
          <div key={item.item_code} className="flex flex-col items-center gap-1 rounded-lg border border-gray-300 p-3 text-center">
            <span className="text-3xl">{item.icon}</span>
            <span className="text-sm font-medium">{item.name_en}</span>
            <span className="text-[10px] uppercase text-gray-400">{CATEGORY_LABEL[item.category]}</span>
            {item.owned ? (
              <span className="mt-1 rounded bg-green-100 px-2 py-1 text-xs font-medium text-green-700">Owned ✅</span>
            ) : (
              <button
                type="button"
                disabled={totalStars < item.price || purchasing === item.item_code}
                onClick={() => handlePurchase(item)}
                className="mt-1 rounded bg-black px-3 py-1 text-xs font-medium text-white disabled:opacity-40"
              >
                ⭐ {item.price}
              </button>
            )}
          </div>
        ))}
      </div>

      <a href="/kid" className="mt-auto text-center text-sm text-gray-500 underline">
        Back to dashboard
      </a>
    </main>
  );
}
