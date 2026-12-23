import { z } from "zod";
import { db } from "@/lib/server/db";
import { ApiError, route } from "@/lib/server/http";
import { requireParticipant } from "@/lib/server/session";
import { removeVoices, voiceStored } from "@/lib/server/supabase";

/** Marks the upload finished. It takes the place of any earlier voice message. */
export const POST = route(async (_req, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requireParticipant();
  const { id } = await params;
  const [mine] = z.uuid().safeParse(id).success ? await db()`select 1 from public.recordings where id = ${id} and participant_id = ${me.id}` : [];
  if (!mine) throw new ApiError(404, "NOT_FOUND", "This voice message no longer exists.");
  if (!(await voiceStored(me.id, id))) throw new ApiError(409, "UPLOAD_INCOMPLETE", "The upload didn't finish. Please try again.");
  const old = await db().begin(async (tx) => {
    await tx`select 1 from public.participants where id = ${me.id} for update`;
    await tx`update public.recordings set uploaded_at = coalesce(uploaded_at, now()) where id = ${id}`;
    return tx<{ id: string }[]>`delete from public.recordings where participant_id = ${me.id} and uploaded_at is not null and id <> ${id} returning id`;
  });
  await removeVoices(me.id, old.map((r) => r.id));
});
