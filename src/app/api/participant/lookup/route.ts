import { z } from "zod";
import { sha256 } from "@/lib/crypto";
import { db, getSettings } from "@/lib/server/db";
import { ApiError, b64, body, route } from "@/lib/server/http";

const mask = (email: string) => email.replace(/^(.)[^@]*/, "$1•••");

/** First contact from a personal link. Reveals only what the invitation already said. */
export const POST = route(async (req) => {
  const { auth } = await body(req, z.object({ auth: b64(64) }));
  const [row] = await db()`
    select i.id, i.revoked_at, i.by_message, p.first_name, p.email, p.language,
      exists (select 1 from public.contributions c where c.participant_id = p.id) as started
    from public.invitations i join public.participants p on p.id = i.participant_id
    where i.auth_hash = ${await sha256(auth)}`;
  if (!row) throw new ApiError(404, "UNKNOWN_LINK", "We don't recognise this link.");
  if (row.revoked_at) throw new ApiError(410, "REPLACED_LINK", "A newer invitation has replaced this link.");
  await db()`update public.invitations set opened_at = coalesce(opened_at, now()) where id = ${row.id}`;
  const s = await getSettings();
  return {
    firstName: row.first_name, emailHint: row.email && mask(row.email),
    /** Invited by message: the address they type is saved, until they start writing. */
    asksEmail: row.by_message && !row.started, language: row.language, started: row.started,
    ownerName: s.owner_name, deadline: s.deadline_at, timezone: s.timezone, locked: s.deadline_passed,
  };
});
