import { SignJWT, jwtVerify } from "jose";

// manual §5.3 — kid_session = JWT{ childId, parentId, iat }, valid 12h. Reuses NEXTAUTH_SECRET
// (no separate env var) and jose specifically because middleware.ts runs on the edge runtime,
// where mysql2/bcryptjs aren't available.
const KID_SESSION_MAX_AGE = "12h";

function getSecretKey() {
  return new TextEncoder().encode(process.env.NEXTAUTH_SECRET);
}

export type KidSessionPayload = {
  childId: number;
  parentId: number;
};

export async function signKidSession(payload: KidSessionPayload): Promise<string> {
  return new SignJWT({ childId: payload.childId, parentId: payload.parentId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(KID_SESSION_MAX_AGE)
    .sign(getSecretKey());
}

export async function verifyKidSession(token: string): Promise<KidSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (typeof payload.childId !== "number" || typeof payload.parentId !== "number") return null;
    return { childId: payload.childId, parentId: payload.parentId };
  } catch {
    return null;
  }
}
