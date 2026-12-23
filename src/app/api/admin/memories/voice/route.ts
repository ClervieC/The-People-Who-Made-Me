import { z } from "zod";
import { db } from "@/lib/server/db";
import { ApiError, body, route } from "@/lib/server/http";
import { releasedKey } from "@/lib/server/reveal";
import { requireAdmin, voiceUrl } from "@/lib/server/supabase";

export const POST = route(async (req) => {
  await requireAdmin();
  await releasedKey();
  const { id } = await body(req, z.object({ id: z.uuid() }));
  const [voice] = await db()<{ id: string }[]>`select id from public.recordings where participant_id = ${id} and uploaded_at is not null`;
  if (!voice) throw new ApiError(404, "NOT_FOUND", "There is no voice message.");
  return { url: await voiceUrl(id, voice.id) };
});
