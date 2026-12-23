import { z } from "zod";
import { db } from "@/lib/server/db";
import { body, route } from "@/lib/server/http";
import { requireParticipant } from "@/lib/server/session";

const Letter = z.object({
  choice: z.enum(["yes", "online", "undecided"]),
  status: z.enum(["planning", "sent", "unsure"]).nullable(),
});

export const PUT = route(async (req) => {
  const me = await requireParticipant();
  const { choice, status } = await body(req, Letter);
  const kept = choice === "yes" ? status : null;
  await db()`
    insert into public.letters (participant_id, choice, status) values (${me.id}, ${choice}, ${kept})
    on conflict (participant_id) do update set choice = excluded.choice, status = excluded.status`;
});
