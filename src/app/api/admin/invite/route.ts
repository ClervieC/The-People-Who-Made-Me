import { z } from "zod";
import { body, route } from "@/lib/server/http";
import { invite, messageInvitation } from "@/lib/server/invitations";
import { requireAdmin } from "@/lib/server/supabase";

/** One person per request, so the dashboard can show progress and retry individually. */
export const POST = route(async (req) => {
  await requireAdmin();
  const { id, byMessage } = await body(req, z.object({ id: z.uuid(), byMessage: z.boolean().default(false) }));
  if (byMessage) return { text: await messageInvitation(id) };
  return { result: await invite(id) };
});
