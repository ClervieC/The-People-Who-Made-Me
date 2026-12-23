import { db } from "@/lib/server/db";
import { ApiError, route } from "@/lib/server/http";
import { requireParticipant } from "@/lib/server/session";

/** Only for a signed-in participant who has chosen to send a letter. */
export const GET = route(async () => {
  const me = await requireParticipant();
  const [row] = await db()`select 1 from public.letters where participant_id = ${me.id} and choice = 'yes'`;
  if (!row) throw new ApiError(403, "NO_LETTER", "Choose the handwritten letter first.");
  const address = process.env.POSTAL_ADDRESS;
  if (!address) throw new ApiError(503, "NO_ADDRESS", "The postal address hasn't been added yet.");
  return { address: address.replace(/\\n/g, "\n") };
});
