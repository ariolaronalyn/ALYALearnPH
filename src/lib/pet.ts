import { eq } from "drizzle-orm";
import { db } from "./db";
import { children, pets } from "./db/schema";
import { daysBetween, manilaToday } from "./manilaDate";

export type PetType = "dragon" | "firefly";
export type PetStage = "egg" | "baby" | "teen" | "adult";

type Executor = Pick<typeof db, "select" | "insert" | "update">;

// BP §5.2 gives no exact xp numbers for egg->baby->teen->adult — reasonable flagged defaults,
// roughly "a few days of worksheets" per stage at ~1 xp per completed worksheet.
function stageForXp(xp: number): PetStage {
  if (xp >= 70) return "adult";
  if (xp >= 30) return "teen";
  if (xp >= 10) return "baby";
  return "egg";
}

// BP §5.2 — pet gets "sad" (happiness drops) the longer a child is away. Computed reactively
// from children.last_active_date rather than a stored/decremented value — no cron exists to
// tick it down, and this gives the identical user-facing effect without one. Floors at 20
// (never fully "dead") so a returning child always has something to cheer back up.
function happinessFromInactivity(lastActiveDate: string | null): number {
  if (!lastActiveDate) return 100;
  const daysSince = daysBetween(manilaToday(), lastActiveDate);
  return Math.max(20, 100 - daysSince * 15);
}

export type PetView = {
  id: number;
  petType: string | null;
  petName: string | null;
  stage: PetStage;
  happiness: number;
  xp: number;
};

export async function getPet(childId: number, executor: Executor = db): Promise<PetView | null> {
  const [pet] = await executor.select().from(pets).where(eq(pets.childId, childId));
  if (!pet) return null;
  const [child] = await executor.select().from(children).where(eq(children.id, childId));

  return {
    id: pet.id,
    petType: pet.petType,
    petName: pet.petName,
    stage: (pet.stage as PetStage) ?? "egg",
    happiness: happinessFromInactivity(child?.lastActiveDate ?? null),
    xp: pet.xp ?? 0,
  };
}

// One pet per child, ever — a second hatch call just returns the existing pet (idempotent,
// matching the pattern used elsewhere for one-time child actions).
export async function hatchPet(childId: number, petType: PetType, petName: string): Promise<PetView> {
  const existing = await getPet(childId);
  if (existing) return existing;

  await db.insert(pets).values({
    childId,
    petType,
    petName: petName.slice(0, 50),
    hatchDate: new Date(),
    stage: "egg",
    happiness: 100,
    xp: 0,
  });
  return (await getPet(childId))!;
}

// Called once per completed worksheet (recordWorksheetResult.ts) — no-op if the child hasn't
// hatched a pet yet (hatching is optional/first-run, not forced).
export async function awardPetXp(childId: number, amount: number, executor: Executor = db): Promise<void> {
  const [pet] = await executor.select().from(pets).where(eq(pets.childId, childId));
  if (!pet) return;
  const xp = (pet.xp ?? 0) + amount;
  await executor.update(pets).set({ xp, stage: stageForXp(xp) }).where(eq(pets.id, pet.id));
}
