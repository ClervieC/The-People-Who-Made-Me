import { z } from "zod";
import { db } from "@/lib/server/db";
import { ApiError, body, route } from "@/lib/server/http";
import { openSecret } from "@/lib/server/link-store";
import { setSession } from "@/lib/server/session";

/** Opens a page with an email address alone. The owner chose this over a password or a code. */
export const POST = route(async (req) => {
  const { email } = await body(req, z.object({ email: z.string().max(254) }));
  const [row] = await db()`
    select i.id, i.auth_hash, i.sealed_secret, p.language
    from public.participants p join public.invitations i on i.participant_id = p.id and i.revoked_at is null
    where p.email = ${email.trim().toLowerCase()} order by i.created_at desc limit 1`;
  if (!row) throw new ApiError(404, "UNKNOWN_EMAIL", "We don't know this address.");
  const secret = row.sealed_secret && openSecret(row.sealed_secret, row.auth_hash);
  if (!secret) throw new ApiError(409, "NEED_LINK", "Please open your personal link once.");
  await db()`update public.invitations set opened_at = coalesce(opened_at, now()) where id = ${row.id}`;
  await setSession("participant", { invitation: row.id }, 60 * 60 * 24 * 30);
  return { secret, language: row.language };
});
