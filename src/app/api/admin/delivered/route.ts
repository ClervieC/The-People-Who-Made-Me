import { z } from "zod";
import { db } from "@/lib/server/db";
import { body, route } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/supabase";

export const POST = route(async (req) => {
  await requireAdmin();
  const { id, delivered } = await body(req, z.object({ id: z.uuid(), delivered: z.boolean() }));
  const at = delivered ? new Date() : null;
  await db()`insert into public.letters (participant_id, delivered_at) values (${id}, ${at})
    on conflict (participant_id) do update set delivered_at = excluded.delivered_at`;
});
