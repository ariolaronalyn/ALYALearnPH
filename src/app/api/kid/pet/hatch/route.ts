import { NextResponse } from "next/server";
import { z } from "zod";
import { requireKidSession } from "@/lib/requireKid";
import { hatchPet } from "@/lib/pet";

const schema = z.object({
  petType: z.enum(["dragon", "firefly"]),
  petName: z.string().min(1).max(50),
});

// BP §5.2 — one-time choice: dragon or firefly, then the child names it. hatchPet() is
// idempotent (a child only ever gets one pet), so a repeat call just returns the existing pet.
export async function POST(req: Request) {
  const child = await requireKidSession();
  if (!child) {
    return NextResponse.json({ error: { code: "NO_SESSION", message: "No kid session." } }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid input" } }, { status: 400 });
  }

  const pet = await hatchPet(child.id, parsed.data.petType, parsed.data.petName);
  return NextResponse.json({ pet });
}
