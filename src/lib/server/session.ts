import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "./db";
import { env } from "./env";
import { ApiError } from "./http";

export function sign(purpose: string, payload: object, ttlSeconds: number): string {
  const data = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + ttlSeconds * 1000 })).toString("base64url");
  return `${data}.${mac(purpose, data)}`;
}

export function verify<T>(purpose: string, token: string | undefined): T | null {
  const [data, sig] = (token ?? "").split(".");
  if (!data || !sig) return null;
  const expected = Buffer.from(mac(purpose, data));
  const actual = Buffer.from(sig);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  const payload = JSON.parse(Buffer.from(data, "base64url").toString());
  return payload.exp > Date.now() ? payload : null;
}

function mac(purpose: string, data: string) {
  const secret = env("SESSION_SECRET");
  if (secret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters.");
  return createHmac("sha256", secret).update(`${purpose}:${data}`).digest("base64url");
}

export async function setSession(name: "participant" | "keeper", payload: object, ttlSeconds: number) {
  (await cookies()).set(`tpwmm_${name}`, sign(name, payload, ttlSeconds), {
    httpOnly: true,
    secure: process.env.APP_URL?.startsWith("https://") ?? true,
    sameSite: "strict",
    path: "/api",
    maxAge: ttlSeconds,
  });
}

async function readSession<T>(name: "participant" | "keeper"): Promise<T | null> {
  return verify<T>(name, (await cookies()).get(`tpwmm_${name}`)?.value);
}

export type Participant = { id: string; first_name: string; last_name: string; email: string | null; language: "en" | "fr" };

/** The participant is always taken from the session, never from the request. */
export async function requireParticipant(): Promise<Participant> {
  const session = await readSession<{ invitation: string }>("participant");
  if (session) {
    const [row] = await db()<Participant[]>`
      select p.id, p.first_name, p.last_name, p.email, p.language
      from public.invitations i join public.participants p on p.id = i.participant_id
      where i.id = ${session.invitation} and i.revoked_at is null`;
    if (row) return row;
  }
  throw new ApiError(401, "NO_SESSION", "Please open your personal link again.");
}

export async function requireKeeper() {
  if (!(await readSession("keeper"))) throw new ApiError(401, "NO_SESSION", "Please open your recovery file again.");
}
