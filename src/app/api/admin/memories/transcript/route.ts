import { z } from "zod";
import { db } from "@/lib/server/db";
import { body, route } from "@/lib/server/http";
import { releasedKey } from "@/lib/server/reveal";
import { requireAdmin } from "@/lib/server/supabase";

export const PUT = route(async (req) => {
  await requireAdmin();
  await releasedKey();
  const { id, transcript } = await body(req, z.object({ id: z.uuid(), transcript: z.string().max(3_000_000) }));
  await db()`insert into public.letters (participant_id, transcript) values (${id}, ${transcript || null})
    on conflict (participant_id) do update set transcript = excluded.transcript`;
});
