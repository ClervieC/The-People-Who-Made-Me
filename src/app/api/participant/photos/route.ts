import { db, getSettings } from "@/lib/server/db";
import { ApiError, route } from "@/lib/server/http";
import { requireParticipant } from "@/lib/server/session";
import { removePhotos, uploadUrls } from "@/lib/server/supabase";

/** Reserves a photograph and returns one-time upload addresses for the encrypted files. */
export const POST = route(async () => {
  const me = await requireParticipant();
  if ((await getSettings()).deadline_passed) throw new ApiError(423, "DEADLINE_PASSED", "The deadline has passed.");

  // Clear uploads abandoned more than three hours ago (their addresses expire after two).
  const stale = await db()<{ id: string }[]>`
    delete from public.photos where participant_id = ${me.id} and uploaded_at is null
      and created_at < now() - interval '3 hours' returning id`;
  await removePhotos(me.id, stale.map((p) => p.id));

  const [{ n }] = await db()`select count(*)::int as n from public.photos where participant_id = ${me.id} and uploaded_at is null`;
  if (n >= 40) throw new ApiError(429, "TOO_MANY_UPLOADS", "Too many unfinished uploads. Please try again later.");
  const [photo] = await db()<{ id: string }[]>`insert into public.photos (participant_id) values (${me.id}) returning id`;
  return { id: photo.id, urls: await uploadUrls(me.id, photo.id) };
});
