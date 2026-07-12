import { requireKidSession } from "@/lib/requireKid";
import { getAvgUnlockedLevel } from "@/lib/getAvgUnlockedLevel";
import { uiModeFor } from "@/lib/uiMode";
import { ModeProvider } from "@/components/ModeProvider";

export default async function KidLayout({ children }: { children: React.ReactNode }) {
  // middleware.ts already verifies kid_session before this route renders.
  // Fullscreen/idle logic (manual §3) lands with the real Kid Dashboard in Phase 4.
  const child = await requireKidSession();
  const mode = child ? uiModeFor(await getAvgUnlockedLevel(child.id)) : "quest";

  return (
    <ModeProvider mode={mode}>
      <div className="min-h-screen bg-[var(--cream)]">{children}</div>
    </ModeProvider>
  );
}
