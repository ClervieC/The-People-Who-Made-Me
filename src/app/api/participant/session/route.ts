import { z } from "zod";
import { sha256 } from "@/lib/crypto";
import { db } from "@/lib/server/db";
import { ApiError, b64, body, route } from "@/lib/server/http";
import { setSession } from "@/lib/server/session";

export const POST = route(async (req) => {
  const { auth, email } = await body(req, z.object({ auth: b64(64), email: z.string().max(254) }));
  const [row] = await db()`
    select i.id, i.participant_id, i.by_message, p.email,
      exists (select 1 from public.contributions c where c.participant_id = p.id) as started
    from public.invitations i join public.participants p on p.id = i.participant_id
    where i.auth_hash = ${await sha256(auth)} and i.revoked_at is null`;
  if (!row) throw new ApiError(404, "UNKNOWN_LINK", "We don't recognise this link.");
  const typed = email.trim().toLowerCase();
  if (row.by_message && !row.started) {
    // Invited by WhatsApp or SMS: this is how the owner gets their address.
    if (!z.email().safeParse(typed).success) throw new ApiError(400, "BAD_EMAIL", "This email doesn't look right.");
    await db()`update public.participants set email = ${typed} where id = ${row.participant_id}`.catch((e) => {
      if (e?.code === "23505") throw new ApiError(409, "EMAIL_TAKEN", "This address already belongs to another invitation.");
      throw e;
    });
  } else if (row.email !== typed) {
    throw new ApiError(403, "WRONG_EMAIL", "That isn't the address this invitation was sent to.");
  }
  await setSession("participant", { invitation: row.id }, 60 * 60 * 24 * 30);
});
