import { z } from "zod";
import { db } from "@/lib/server/db";
import { body, route } from "@/lib/server/http";
import { releasedKey } from "@/lib/server/reveal";
import { requireAdmin } from "@/lib/server/supabase";

/** Remembers that this person's envelope has been opened. */
export const POST = route(async (req) => {
  await requireAdmin();
  await releasedKey();
  const { id } = await body(req, z.object({ id: z.uuid() }));
  await db()`insert into public.openings (participant_id) select id from public.participants where id = ${id} on conflict do nothing`;
});
