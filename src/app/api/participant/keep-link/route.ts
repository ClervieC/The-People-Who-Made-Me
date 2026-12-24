import { z } from "zod";
import { deriveLink, sha256 } from "@/lib/crypto";
import { db } from "@/lib/server/db";
import { ApiError, b64, body, route } from "@/lib/server/http";
import { sealSecret } from "@/lib/server/link-store";
import { requireParticipant } from "@/lib/server/session";

/** For links made before email login, or by the keeper: stored the next time they are used. */
export const POST = route(async (req) => {
  const me = await requireParticipant();
  const { secret } = await body(req, z.object({ secret: b64(64) }));
  const link = await deriveLink(secret).catch(() => { throw new ApiError(400, "INVALID", "This link is incomplete."); });
  const hash = await sha256(link.auth);
  await db()`update public.invitations set sealed_secret = ${sealSecret(secret, hash)}
    where auth_hash = ${hash} and participant_id = ${me.id} and revoked_at is null and sealed_secret is null`;
});
