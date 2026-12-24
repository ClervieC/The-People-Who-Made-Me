import { db } from "@/lib/server/db";
import { ApiError, route } from "@/lib/server/http";
import { requireParticipant } from "@/lib/server/session";

export const POST = route(async () => {
  const me = await requireParticipant();
  const [{ n }] = await db()`
    select count(*)::int as n from public.photos where participant_id = ${me.id} and uploaded_at is not null`;
  // The message can't be checked here: it is encrypted. The page does it.
  if (n < 2) throw new ApiError(400, "NEED_PHOTOS", "Please add at least two photographs.");
  const [row] = await db()`
    update public.contributions set submitted_at = coalesce(submitted_at, now())
    where participant_id = ${me.id} returning submitted_at`;
  if (!row) throw new ApiError(400, "NOTHING_SAVED", "Nothing has been saved yet.");
  return { submittedAt: row.submitted_at };
});
