import { z } from "zod";
import { PersonInput } from "@/lib/person";
import { db } from "@/lib/server/db";
import { ApiError, body, route } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/supabase";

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
    const [clash] = await tx`select 1 from public.participants where email = ${p.email} and id <> ${id}`;
    if (clash) throw new ApiError(409, "DUPLICATE", "Someone with this email is already in the book.");
    await tx`update public.participants set ${tx(p, "first_name", "last_name", "email", "language")} where id = ${id}`;
    if (before.email === p.email) return { linkRevoked: false };
    // A corrected address means the earlier email went to the wrong place.
    const revoked = await tx`
      update public.invitations set revoked_at = now() where participant_id = ${id} and revoked_at is null
        and not exists (select 1 from public.contributions where participant_id = ${id}) returning id`;
    return { linkRevoked: revoked.length > 0 };
  });
});

export const DELETE = route(async (_req, c: Ctx) => {
  await requireAdmin();
  const id = await idOf(c);
  await db().begin(async (tx) => {
    await tx`select 1 from public.participants where id = ${id} for update`;
    const [begun] = await tx`select 1 from public.contributions where participant_id = ${id}`;
    if (begun) throw new ApiError(409, "HAS_CONTENT", "They've already written something, so they can't be removed.");
    await tx`delete from public.participants where id = ${id}`;
  });
});
