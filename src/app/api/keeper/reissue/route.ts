import { z } from "zod";
import { sha256 } from "@/lib/crypto";
import { db } from "@/lib/server/db";
import { ApiError, b64, body, route } from "@/lib/server/http";
import { requireKeeper } from "@/lib/server/session";

/** Replaces a lost link. The new secret stays in the keeper's browser. */
export const POST = route(async (req) => {
  await requireKeeper();
  const { id, auth, wrapped } = await body(req, z.object({ id: z.uuid(), auth: b64(64), wrapped: b64(200) }));
  const hash = await sha256(auth);
  await db().begin(async (tx) => {
    await tx`select 1 from public.participants where id = ${id} for update`;
    const [row] = await tx`update public.contributions set wrapped_key = ${wrapped} where participant_id = ${id} returning 1`;
    if (!row) throw new ApiError(404, "NOT_FOUND", "This person hasn't started yet. A normal invitation can be resent instead.");
    await tx`update public.invitations set revoked_at = now() where participant_id = ${id} and revoked_at is null`;
    await tx`insert into public.invitations (participant_id, auth_hash, sent_at) values (${id}, ${hash}, now())`;
  });
});
