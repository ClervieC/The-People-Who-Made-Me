import { z } from "zod";
import { db, getSettings } from "@/lib/server/db";
import { body, route } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/supabase";

export const GET = route(async () => {
  await requireAdmin();
  const [settings, people] = await Promise.all([
    getSettings(),
    db()`
      select p.id, p.first_name, p.last_name, p.email, p.language, coalesce(q.asked, false) as asked, q.choice, coalesce(q.ideas, '') as ideas, q.answered_at,
        i.sent_at, coalesce(i.by_message, false) as by_message, i.sealed_secret is not null as email_opens
      from public.participants p
      left join public.party_poll q on q.participant_id = p.id
      left join lateral (select sent_at, by_message, sealed_secret from public.invitations where participant_id = p.id and revoked_at is null
        order by created_at desc limit 1) i on true
      order by lower(p.first_name), lower(p.last_name)`,
  ]);
  return { people, timezone: settings.timezone, ownerName: settings.owner_name };
});

/** Chooses who sees the question. */
export const PUT = route(async (req) => {
  await requireAdmin();
  const { ids, asked } = await body(req, z.object({ ids: z.array(z.uuid()).min(1).max(500), asked: z.boolean() }));
  await db()`insert into public.party_poll (participant_id, asked)
    select id, ${asked} from public.participants where id in ${db()(ids)}
    on conflict (participant_id) do update set asked = excluded.asked`;
});
