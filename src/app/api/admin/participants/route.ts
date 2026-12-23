import { z } from "zod";
import { db } from "@/lib/server/db";
import { ApiError, body, route } from "@/lib/server/http";
import { PersonInput } from "@/lib/person";
import { requireAdmin } from "@/lib/server/supabase";

/** Adds one person or a whole CSV. Addresses already in the book are left alone. */
export const POST = route(async (req) => {
  await requireAdmin();
  const { people } = await body(req, z.object({ people: z.array(PersonInput).min(1).max(500) }));
  const rows = [...new Map(people.map((p) => [p.email ?? `${p.first_name} ${p.last_name}`.toLowerCase(), p])).values()];
  // Without an address, importing the same file twice would add people again: go by name instead.
  const known = people.length > 1 ? await db()`select lower(first_name || ' ' || last_name) as name from public.participants` : [];
  const fresh = rows.filter((p) => p.email || !known.some((k) => k.name === `${p.first_name} ${p.last_name}`.toLowerCase()));
  if (!fresh.length) return { added: 0, skipped: people.length };
  const added = await db()`
    insert into public.participants ${db()(fresh, "first_name", "last_name", "email", "language")}
    on conflict (email) do nothing returning id`;
  if (people.length === 1 && !added.length) throw new ApiError(409, "DUPLICATE", "Someone with this email is already in the book.");
  return { added: added.length, skipped: people.length - added.length };
});
