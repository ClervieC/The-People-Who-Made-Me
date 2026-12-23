import { z } from "zod";
import { db } from "@/lib/server/db";
import { ApiError, body, route } from "@/lib/server/http";
import { requireParticipant } from "@/lib/server/session";

/** Stays open after the book's deadline: the party comes later. */
export const PUT = route(async (req) => {
  const me = await requireParticipant();
  const { choice, ideas } = await body(req, z.object({ choice: z.enum(["january", "summer"]).nullable(), ideas: z.string().trim().max(1_000_000) }));
  const [saved] = await db()`update public.party_poll set choice = ${choice}, ideas = ${ideas}, answered_at = ${choice || ideas ? new Date() : null}
    where participant_id = ${me.id} and asked returning answered_at`;
  if (!saved) throw new ApiError(404, "NOT_ASKED", "This question is closed.");
});
