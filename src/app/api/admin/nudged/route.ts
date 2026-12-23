import { z } from "zod";
import { db } from "@/lib/server/db";
import { body, route } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/supabase";

/** The owner nudged this person herself, by WhatsApp or SMS. */
export const POST = route(async (req) => {
  await requireAdmin();
  const { id } = await body(req, z.object({ id: z.uuid() }));
  await db()`update public.participants set reminded_at = now() where id = ${id}`;
});
