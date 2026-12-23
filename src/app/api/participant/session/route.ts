import { z } from "zod";
import { sha256 } from "@/lib/crypto";
import { db } from "@/lib/server/db";
import { ApiError, b64, body, route } from "@/lib/server/http";
import { setSession } from "@/lib/server/session";

export const POST = route(async (req) => {
  const { auth, email } = await body(req, z.object({ auth: b64(64), email: z.string().max(254) }));
  const [row] = await db()`
    select i.id, p.email from public.invitations i join public.participants p on p.id = i.participant_id
    where i.auth_hash = ${await sha256(auth)} and i.revoked_at is null`;
  if (!row) throw new ApiError(404, "UNKNOWN_LINK", "We don't recognise this link.");
  if (row.email !== email.trim().toLowerCase()) {
    throw new ApiError(403, "WRONG_EMAIL", "That isn't the address this invitation was sent to.");
  }
  await setSession("participant", { invitation: row.id }, 60 * 60 * 24 * 30);
});
