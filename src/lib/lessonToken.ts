import { SignJWT, jwtVerify } from "jose";
import type { Subject } from "./placement";

// Signs the correct-answer key for a generated lesson batch (jose, same dependency/pattern as
// kid_session). The client sees the answers too — needed for true instant feedback in a kids'
// app, not a high-stakes system — but /api/progress re-verifies every submission against this
// signed truth rather than trusting whatever the client reports, so stars stay
// server-authoritative even though "the answer is in the payload" isn't hidden.
const LESSON_TOKEN_MAX_AGE = "30m";

function getSecretKey() {
  return new TextEncoder().encode(process.env.NEXTAUTH_SECRET);
}

export type LessonAnswerKey = {
  instanceId: string;
  templateId: number;
  correctTileIds: string[]; // select-one / select-all / drag-collect (identity-filtered); for
  // select-in-order this array's ORDER is the required tap sequence (mastery's sound_sequence)
  mode?: string;
  pairs?: Record<string, string>; // drag-pairs: draggable tileId -> correct zoneId
  targetCount?: number; // drag-collect count-exact (count_out_exactly) — identity doesn't matter
};

export type LessonTokenPayload = {
  childId: number;
  subject: Subject;
  worksheetCode: string;
  level: number;
  noFail: boolean;
  answers: LessonAnswerKey[];
};

export async function signLessonToken(payload: LessonTokenPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(LESSON_TOKEN_MAX_AGE)
    .sign(getSecretKey());
}

export async function verifyLessonToken(token: string): Promise<LessonTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (typeof payload.childId !== "number" || !Array.isArray(payload.answers)) return null;
    return payload as unknown as LessonTokenPayload;
  } catch {
    return null;
  }
}

// manual §8.3 — mastery test token. Separate from LessonTokenPayload (no worksheetCode to
// advance; on pass the whole level advances instead), same signing mechanism/secret.
const MASTERY_TOKEN_MAX_AGE = "20m";

export type MasteryTokenPayload = {
  childId: number;
  subject: Subject;
  level: number;
  answers: LessonAnswerKey[];
};

export async function signMasteryToken(payload: MasteryTokenPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(MASTERY_TOKEN_MAX_AGE)
    .sign(getSecretKey());
}

export async function verifyMasteryToken(token: string): Promise<MasteryTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (typeof payload.childId !== "number" || !Array.isArray(payload.answers)) return null;
    return payload as unknown as MasteryTokenPayload;
  } catch {
    return null;
  }
}
