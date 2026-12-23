import { db } from "@/lib/server/db";
import { ApiError, route } from "@/lib/server/http";
import { requireParticipant } from "@/lib/server/session";

export const POST = route(async () => {
  const me = await requireParticipant();
  const [{ n }] = await db()`
    select count(*)::int as n from public.photos where participant_id = ${me.id} and uploaded_at is not null`;
  if (n === 1) throw new ApiError(400, "ONE_PHOTO", "Please add at least one more photograph, or remove the one you added.");
  const [row] = await db()`
    update public.contributions set submitted_at = coalesce(submitted_at, now())
    where participant_id = ${me.id} returning submitted_at`;
  if (!row) throw new ApiError(400, "NOTHING_SAVED", "Nothing has been saved yet.");
  return { submittedAt: row.submitted_at };
});
