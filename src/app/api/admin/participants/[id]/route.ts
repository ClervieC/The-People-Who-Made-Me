import { z } from "zod";
import { PersonInput } from "@/lib/person";
import { db } from "@/lib/server/db";
import { ApiError, body, route } from "@/lib/server/http";
import { eraseFiles, requireAdmin } from "@/lib/server/supabase";

type Ctx = { params: Promise<{ id: string }> };
const idOf = async ({ params }: Ctx) => {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) throw new ApiError(404, "NOT_FOUND", "This participant no longer exists.");
  return id;
};

export const PATCH = route(async (req, c: Ctx) => {
  await requireAdmin();
  const id = await idOf(c);
  const p = await body(req, PersonInput);
  return db().begin(async (tx) => {
    const [before] = await tx`select email from public.participants where id = ${id} for update`;
    if (!before) throw new ApiError(404, "NOT_FOUND", "This participant no longer exists.");
    if (!p.email && before.email) {
      const [begun] = await tx`select 1 from public.contributions where participant_id = ${id}`;
      if (begun) throw new ApiError(400, "INVALID", "They need their email to come back to their page, so it can be changed but not removed.");
    }
    const [clash] = await tx`select 1 from public.participants where email = ${p.email} and id <> ${id}`;
    if (clash) throw new ApiError(409, "DUPLICATE", "Someone with this email is already in the book.");
    await tx`update public.participants set ${tx(p, "first_name", "last_name", "email", "language")} where id = ${id}`;
    if (before.email === p.email) return { linkRevoked: false };
    // A corrected address means the earlier email went to the wrong place. A link sent by message didn't.
    const revoked = await tx`
      update public.invitations set revoked_at = now() where participant_id = ${id} and revoked_at is null and not by_message
        and not exists (select 1 from public.contributions where participant_id = ${id}) returning id`;
    return { linkRevoked: revoked.length > 0 };
  });
});

/** Erases a person and everything they sent, files included. There is no way back. */
export const DELETE = route(async (req, c: Ctx) => {
  await requireAdmin();
  const id = await idOf(c);
  const { withContent } = await body(req, z.object({ withContent: z.boolean() }));
  await db().begin(async (tx) => {
    const [person] = await tx`select 1 from public.participants where id = ${id} for update`;
    if (!person) throw new ApiError(404, "NOT_FOUND", "This participant no longer exists.");
    const [begun] = await tx`select 1 from public.contributions where participant_id = ${id}`;
    // They may have started since the dashboard was loaded.
    if (begun && !withContent) throw new ApiError(409, "HAS_CONTENT", "They’ve started writing in the meantime. Nothing was deleted. Try again if you still want to.");
    const photos = await tx<{ id: string }[]>`select id from public.photos where participant_id = ${id}`;
    const voices = await tx<{ id: string }[]>`select id from public.recordings where participant_id = ${id}`;
    await tx`delete from public.participants where id = ${id}`;
    // Last, so a storage problem undoes the rest and it can simply be tried again.
    await eraseFiles(id, photos.map((p) => p.id), voices.map((v) => v.id));
  });
});
