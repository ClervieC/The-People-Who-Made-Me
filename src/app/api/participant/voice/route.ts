import { db, getSettings } from "@/lib/server/db";
import { ApiError, route } from "@/lib/server/http";
import { requireParticipant } from "@/lib/server/session";
import { removeVoices, voiceUploadUrl } from "@/lib/server/supabase";

/** Reserves a voice message and returns a one-time upload address for the encrypted file. */
export const POST = route(async () => {
  const me = await requireParticipant();
  if ((await getSettings()).deadline_passed) throw new ApiError(423, "DEADLINE_PASSED", "The deadline has passed.");
  const stale = await db()<{ id: string }[]>`
    delete from public.recordings where participant_id = ${me.id} and uploaded_at is null
      and created_at < now() - interval '3 hours' returning id`;
  await removeVoices(me.id, stale.map((r) => r.id));

  const [{ n }] = await db()`select count(*)::int as n from public.recordings where participant_id = ${me.id} and uploaded_at is null`;
  if (n >= 20) throw new ApiError(429, "TOO_MANY_UPLOADS", "Too many unfinished uploads. Please try again later.");
  const [voice] = await db()<{ id: string }[]>`insert into public.recordings (participant_id) values (${me.id}) returning id`;
  return { id: voice.id, url: await voiceUploadUrl(me.id, voice.id) };
});

export const DELETE = route(async () => {
  const me = await requireParticipant();
  const gone = await db()<{ id: string }[]>`delete from public.recordings where participant_id = ${me.id} returning id`;
  await removeVoices(me.id, gone.map((r) => r.id));
});
