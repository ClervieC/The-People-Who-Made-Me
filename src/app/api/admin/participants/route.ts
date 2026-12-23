import { z } from "zod";
import { db } from "@/lib/server/db";
import { ApiError, body, route } from "@/lib/server/http";
import { PersonInput } from "@/lib/person";
import { requireAdmin } from "@/lib/server/supabase";

/** Adds one person or a whole CSV. Addresses already in the book are left alone. */
export const POST = route(async (req) => {
  await requireAdmin();
  const { people } = await body(req, z.object({ people: z.array(PersonInput).min(1).max(500) }));
  const rows = [...new Map(people.map((p) => [p.email, p])).values()];
  const added = await db()`
    insert into public.participants ${db()(rows, "first_name", "last_name", "email", "language")}
    on conflict (email) do nothing returning id`;
  if (people.length === 1 && !added.length) throw new ApiError(409, "DUPLICATE", "Someone with this email is already in the book.");
  return { added: added.length, skipped: people.length - added.length };
});
