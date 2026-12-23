import { z } from "zod";
import { db } from "@/lib/server/db";
import { ApiError, body, route } from "@/lib/server/http";
import { requireParticipant } from "@/lib/server/session";
import { photoStored, removePhotos } from "@/lib/server/supabase";

const MAX_PHOTOS = 10;
type Ctx = { params: Promise<{ id: string }> };
const uuid = (v: string) => {
  if (!z.uuid().safeParse(v).success) throw new ApiError(404, "NOT_FOUND", "This photograph no longer exists.");
  return v;
};

/** Marks an upload finished, optionally swapping out the photograph it replaces. */
export const POST = route(async (req, { params }: Ctx) => {
  const me = await requireParticipant();
  const id = uuid((await params).id);
  const { replaces } = await body(req, z.object({ replaces: z.uuid().optional() }));
  const [mine] = await db()`select 1 from public.photos where id = ${id} and participant_id = ${me.id}`;
  if (!mine) throw new ApiError(404, "NOT_FOUND", "This photograph no longer exists.");
  if (!(await photoStored(me.id, id))) throw new ApiError(409, "UPLOAD_INCOMPLETE", "The upload didn't finish. Please try again.");

  const removed = await db().begin(async (tx) => {
    await tx`select 1 from public.participants where id = ${me.id} for update`;
    const old = replaces
      ? await tx<{ id: string }[]>`delete from public.photos where id = ${replaces} and participant_id = ${me.id} returning id`
      : [];
    const [{ n }] = await tx`
      select count(*)::int as n from public.photos where participant_id = ${me.id} and uploaded_at is not null and id <> ${id}`;
    if (n >= MAX_PHOTOS) throw new ApiError(409, "TOO_MANY_PHOTOS", `You can add up to ${MAX_PHOTOS} photographs.`);
    await tx`update public.photos set uploaded_at = coalesce(uploaded_at, now()) where id = ${id}`;
    return old;
  });
  await removePhotos(me.id, removed.map((p) => p.id));
});

export const DELETE = route(async (_req, { params }: Ctx) => {
  const me = await requireParticipant();
  const id = uuid((await params).id);
  const gone = await db()<{ id: string }[]>`
    delete from public.photos where id = ${id} and participant_id = ${me.id} returning id`;
  await removePhotos(me.id, gone.map((p) => p.id));
});
