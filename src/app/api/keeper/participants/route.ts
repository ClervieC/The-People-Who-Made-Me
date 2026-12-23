import { db } from "@/lib/server/db";
import { route } from "@/lib/server/http";
import { requireKeeper } from "@/lib/server/session";

/** People who have started, with their sealed key (never their contribution). */
export const GET = route(async () => {
  await requireKeeper();
  return { people: await db()`
    select p.id, p.first_name, p.last_name, coalesce(p.email, '') as email, c.sealed_key
    from public.participants p join public.contributions c on c.participant_id = p.id
    order by lower(p.first_name)` };
});
