import { z } from "zod";
import { db } from "@/lib/server/db";
import { body, route } from "@/lib/server/http";
import { releasedKey } from "@/lib/server/reveal";
import { downloadUrls, requireAdmin } from "@/lib/server/supabase";

export const POST = route(async (req) => {
  await requireAdmin();
  await releasedKey();
  const { id, size } = await body(req, z.object({ id: z.uuid(), size: z.enum(["full", "thumb"]) }));
  const photos = await db()<{ id: string }[]>`
    select id from public.photos where participant_id = ${id} and uploaded_at is not null`;
  return { urls: await downloadUrls(id, photos.map((p) => p.id), size) };
});
